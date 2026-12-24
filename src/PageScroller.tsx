import React from 'react'
import { FullPageProvider } from './hooks/useFullPage'
import Page from './Page'
import PageIndicator, { PageIndicatorProps } from './PageIndicator'
import PageNav, { PageNavProps } from './PageNav'
import { getValidChildren } from './helper'
import {
  createNavigationEngine,
  isPageIndex,
  pageAtScroll,
  type NavigationProps
} from './core/navigation'
import type { PageProps } from './Page'
import type {
  FullPageNavigationHandle,
  PageChangeEvent,
  PageChangeTrigger,
  ResponsiveMode
} from './types'

function validateRange(name: string, value?: number, max = Infinity): void {
  if (
    value !== undefined &&
    (!Number.isFinite(value) || value < 0 || value > max)
  ) {
    const range = max === Infinity ? 'non-negative' : `between 0 and ${max} ms`
    throw new RangeError(`${name} must be finite and ${range}`)
  }
}

type PageScrollerProps = Pick<
  React.HTMLAttributes<HTMLDivElement>,
  | 'children'
  | 'style'
  | 'className'
  | 'role'
  | 'aria-label'
  | 'tabIndex'
  | 'onKeyDown'
> &
  NavigationProps & {
    navigationHandle?: FullPageNavigationHandle
    focusOnPageChange?: boolean
    announcePageChanges?: boolean
    getPageLabel?: (pageNumber: number, totalPages: number) => string
    scrollLockDuration?: number
    scrollDuration?: number
    scrollContainer?: boolean
    wheelThreshold?: number
    touchThreshold?: number
    automaticScrolling?: boolean
    responsiveMode?: ResponsiveMode
    responsiveBreakpoint?: number
    initialPageIndex?: number
    sectionIds?: string[]
    syncHash?: boolean
    preserveActivePage?: boolean
    keyboardNavigation?: boolean
    respectReducedMotion?: boolean
    dynamicViewport?: boolean
    realignOnResize?: boolean
  }

interface PageScrollerState {
  scrollPos: number
  pageIndex: number
  isTransitioning: boolean
  scrollAgain: boolean
  normalFlow: boolean
}

const pagesOf = (children: React.ReactNode) =>
  getValidChildren(children).filter((child) => child.type === Page)

export default class PageScroller extends React.Component<
  PageScrollerProps,
  PageScrollerState
> {
  #pages = 0
  #scrollLocker: ReturnType<typeof setTimeout> | null = null
  #pendingTransition: PageChangeEvent | null = null
  #scrollAnimationFrame: number | null = null
  #touchStart: { x: number; y: number } | null = null
  #touchHandled = false
  #status = React.createRef<HTMLSpanElement>()
  #scrollerRef = React.createRef<HTMLDivElement>()
  #viewportObserver?: ResizeObserver
  #pageHeight = 0
  #resizeScrollTop: number | null = null
  readonly #navigation = createNavigationEngine()
  #lastObservedHash: string | null = null
  #lastLocationPageChange: { hash: string; pageIndex: number } | null = null
  #historyFallbackPageIndex =
    this.props.pageIndex ?? this.props.initialPageIndex ?? 0

  state: PageScrollerState = {
    scrollPos: 0,
    pageIndex: this.props.initialPageIndex ?? 0,
    isTransitioning: false,
    scrollAgain: true,
    normalFlow: this.props.responsiveMode === 'flow'
  }

  get #container() {
    return this.props.scrollContainer ? this.#scrollerRef.current : null
  }

  #scrollY() {
    return this.#container?.scrollTop ?? window.scrollY
  }

  #scrollPosition() {
    return this.#container
      ? -this.#container.scrollTop
      : document.body.getBoundingClientRect().top
  }

  get #target() {
    return this.#container ?? window
  }

  #scrollInstantly(top: number) {
    this.#target.scrollTo({ left: 0, top, behavior: 'instant' })
  }

  componentDidMount(): void {
    if (this.#container || this.props.dynamicViewport) this.#configureViewport()
    this.#pageHeight = this.#measurePageHeight()
    this.#listen('addEventListener')
    this.#updateHistoryListeners({}, this.props)
    this.#lastObservedHash = window.location.hash
    const normalFlow = this.#shouldUseNormalFlow()
    if (normalFlow !== this.state.normalFlow) {
      this.#setNormalFlow(normalFlow, this.#initializePageFromLocation)
    } else {
      this.#initializePageFromLocation()
    }
  }

  componentDidUpdate(previousProps: PageScrollerProps): void {
    const { props } = this
    this.#updateHistoryListeners(previousProps, props)
    const childrenChanged = previousProps.children !== props.children
    const disabledAutomaticScrolling =
      props.automaticScrolling === false &&
      previousProps.automaticScrolling !== false
    if (disabledAutomaticScrolling) {
      this.#resetInput()
    }

    const viewportChanged =
      previousProps.dynamicViewport !== props.dynamicViewport
    if (
      viewportChanged ||
      previousProps.realignOnResize !== props.realignOnResize
    ) {
      this.#configureViewport()
    }
    const responsivePropsChanged =
      viewportChanged ||
      previousProps.responsiveMode !== props.responsiveMode ||
      previousProps.responsiveBreakpoint !== props.responsiveBreakpoint
    if (
      props.pageIndex !== undefined &&
      props.pageIndex !== previousProps.pageIndex
    ) {
      const { event: change, align } = this.#navigation.resolveControlled(
        previousProps.pageIndex ?? this.state.pageIndex,
        props.pageIndex
      )
      if (change.trigger === 'controlled') {
        props.onBeforePageChange?.(change)
      }
      const commit = (): void => {
        this.#commitPageChange(change, align)
      }
      if (
        responsivePropsChanged &&
        this.state.normalFlow !== this.#shouldUseNormalFlow()
      ) {
        this.#setNormalFlow(this.#shouldUseNormalFlow(), commit)
      } else {
        if (responsivePropsChanged) this.#handleResize()
        commit()
      }
      return
    }

    if (props.pageIndex !== undefined && childrenChanged) {
      this.#navigation.clearPending()
    }

    if (responsivePropsChanged) {
      this.#handleResize()
      if (this.state.normalFlow !== this.#shouldUseNormalFlow()) return
    }

    const sectionIdsChanged =
      previousProps.sectionIds?.length !== props.sectionIds?.length ||
      previousProps.sectionIds?.some(
        (sectionId, index) => sectionId !== props.sectionIds?.[index]
      ) === true
    if (sectionIdsChanged && this.#navigateToLocationHash()) {
      return
    }

    if (
      props.preserveActivePage &&
      props.pageIndex === undefined &&
      this.#pages > 0 &&
      childrenChanged
    ) {
      const previousPages = pagesOf(previousProps.children)
      const currentPages = pagesOf(props.children)
      const activePageIndex = this.#getActivePageIndex()
      const activeKey = previousPages[activePageIndex]?.key
      const matchingIndex =
        activeKey == null
          ? -1
          : currentPages.findIndex((page) => page.key === activeKey)
      const nextIndex =
        matchingIndex < 0
          ? Math.min(activePageIndex, this.#pages - 1)
          : matchingIndex

      if (nextIndex !== activePageIndex) {
        const change: PageChangeEvent = {
          previousIndex: activePageIndex,
          nextIndex,
          trigger: 'children'
        }
        props.onBeforePageChange?.(change)
        this.#cancelScrollAnimation()
        this.#scrollInstantly(this.#pageTop(nextIndex))
        this.#resizeScrollTop = this.#scrollY()
        // eslint-disable-next-line @eslint-react/no-set-state-in-component-did-update
        this.setState(
          {
            pageIndex: nextIndex,
            scrollPos: this.#scrollPosition(),
            scrollAgain: disabledAutomaticScrolling || this.state.scrollAgain
          },
          () => {
            if (
              disabledAutomaticScrolling ||
              (this.props.keyboardNavigation &&
                !previousProps.keyboardNavigation)
            ) {
              this.#handleScroll()
            }
            this.#finishPageChange(change)
          }
        )
        return
      }
    }

    if (disabledAutomaticScrolling) {
      if (!this.state.scrollAgain) {
        // eslint-disable-next-line @eslint-react/no-set-state-in-component-did-update
        this.setState({ scrollAgain: true }, this.#handleScroll)
      } else {
        this.#handleScroll()
      }
      return
    }

    if (
      props.keyboardNavigation &&
      !previousProps.keyboardNavigation &&
      this.#pages > 0 &&
      this.#measurePageHeight() > 0
    ) {
      this.#handleScroll()
      return
    }

    const lastPageIndex = Math.max(0, this.#pages - 1)
    if (props.pageIndex === undefined && this.state.pageIndex > lastPageIndex) {
      this.#cancelScrollAnimation()
      // The guard prevents an update loop when pages are removed.
      const change: PageChangeEvent = {
        previousIndex: this.state.pageIndex,
        nextIndex: lastPageIndex,
        trigger: 'children'
      }
      props.onBeforePageChange?.(change)
      // eslint-disable-next-line @eslint-react/no-set-state-in-component-did-update
      this.setState({ pageIndex: lastPageIndex }, () => {
        this.#finishPageChange(change)
      })
    }
  }

  componentWillUnmount(): void {
    this.#viewportObserver?.disconnect()
    this.#listen('removeEventListener')
    this.#updateHistoryListeners(this.props, {})
    this.#resetInput()
    this.#cancelScrollAnimation(true)
  }

  #listen(method: 'addEventListener' | 'removeEventListener') {
    const target: Pick<
      HTMLElement,
      'addEventListener' | 'removeEventListener'
    > = this.#target
    const listen: HTMLElement['addEventListener'] = target[method].bind(target)
    listen('scroll', this.#handleScroll)
    window[method]('resize', this.#handleResize)
    listen('wheel', this.#handleWheel, { passive: false })
    listen('touchstart', this.#handleTouchStart, {
      passive: true
    })
    listen('touchmove', this.#handleTouchMove, {
      passive: false
    })
    listen('touchend', this.#handleTouchEnd)
    listen('touchcancel', this.#handleTouchEnd)
  }

  #getActivePageIndex(): number {
    return this.props.pageIndex ?? this.state.pageIndex
  }

  #updateHistoryListeners(
    previous: PageScrollerProps,
    next: PageScrollerProps
  ): void {
    const hadSections = previous.sectionIds !== undefined
    const hasSections = next.sectionIds !== undefined
    if (hadSections !== hasSections) {
      window[hasSections ? 'addEventListener' : 'removeEventListener'](
        'hashchange',
        this.#handleHashChange
      )
    }
    const wasSyncing = hadSections && previous.syncHash === true
    const syncing = hasSections && next.syncHash === true
    if (wasSyncing !== syncing) {
      window[syncing ? 'addEventListener' : 'removeEventListener'](
        'popstate',
        this.#handlePopState
      )
    }
  }

  #getPageIndexFromHash(): number | null {
    if (
      this.props.sectionIds === undefined ||
      window.location.hash.length <= 1
    ) {
      return null
    }

    let sectionId: string
    try {
      sectionId = decodeURIComponent(window.location.hash.slice(1))
    } catch {
      return null
    }

    const pageIndex = this.props.sectionIds.indexOf(sectionId)
    return pageIndex < 0 ? null : pageIndex
  }

  #navigateToLocationHash(): boolean {
    const pageIndex = this.#getPageIndexFromHash()
    if (pageIndex === null) return false

    const hash = window.location.hash
    if (
      this.#lastLocationPageChange?.hash === hash &&
      this.#lastLocationPageChange.pageIndex === pageIndex
    ) {
      return false
    }

    this.#lastLocationPageChange = { hash, pageIndex }
    this.#lastObservedHash = hash
    return this.#requestPageChange(pageIndex, 'history')
  }

  #handleHashChange = (): void => {
    this.#lastObservedHash = window.location.hash
    this.#navigateToLocationHash()
  }

  #handlePopState = (): void => {
    this.#lastObservedHash = window.location.hash
    const pageIndex = this.#getPageIndexFromHash()
    if (pageIndex !== null) {
      this.#navigateToLocationHash()
    } else if (window.location.hash.length === 0) {
      const fallbackPageIndex = Math.min(
        this.#historyFallbackPageIndex,
        Math.max(0, this.#pages - 1)
      )
      this.#lastLocationPageChange = {
        hash: window.location.hash,
        pageIndex: fallbackPageIndex
      }
      this.#requestPageChange(fallbackPageIndex, 'history')
    }
  }

  #initializePageFromLocation = (): void => {
    const activePageIndex = this.#getActivePageIndex()
    const hashPageIndex = this.#getPageIndexFromHash()
    if (hashPageIndex !== null && hashPageIndex !== activePageIndex) {
      if (this.props.pageIndex === undefined) {
        this.setState({ pageIndex: hashPageIndex }, () => {
          this.#scrollWindowTo(this.#pageTop(hashPageIndex))
        })
      } else {
        this.#navigateToLocationHash()
      }
      return
    }

    if (activePageIndex > 0 && this.#pages > 0) {
      this.#scrollWindowTo(this.#pageTop(activePageIndex))
    } else if (this.#tracksNativeScroll()) {
      this.#handleScroll()
    }
  }

  #canScrollWithin(target: EventTarget | null, deltaY: number): boolean {
    let element = target instanceof Element ? target : null
    while (
      element &&
      element !== this.#container &&
      element !== document.body &&
      element !== document.documentElement
    ) {
      const { overflowY } = window.getComputedStyle(element)
      if (
        (overflowY === 'auto' ||
          overflowY === 'scroll' ||
          overflowY === 'overlay') &&
        element.scrollHeight > element.clientHeight &&
        (deltaY < 0
          ? element.scrollTop > 0
          : element.scrollTop + element.clientHeight < element.scrollHeight - 1)
      ) {
        return true
      }
      element = element.parentElement
    }
    return false
  }

  #ownsInputTarget(target: EventTarget | null): boolean {
    const scroller = this.#scrollerRef.current
    return (
      scroller !== null && target instanceof Node && scroller.contains(target)
    )
  }

  #isNativeInteraction(target: EventTarget | null): boolean {
    if (
      target instanceof Element &&
      target.closest(
        'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]'
      )
    ) {
      return true
    }

    return (
      typeof window.getSelection === 'function' &&
      window.getSelection()?.isCollapsed === false
    )
  }

  #handleWheel = (event: WheelEvent): void => {
    // Some browsers choose delta units based on whether deltaMode was read first.
    const threshold = this.props.wheelThreshold ?? 0
    const mode = threshold > 0 ? event.deltaMode : 0
    if (event.ctrlKey || event.shiftKey) return
    const unit =
      mode === 1
        ? 16
        : mode === 2
          ? (this.#container?.clientHeight ?? window.innerHeight)
          : 1
    this.#handleGesture(
      event,
      'wheel',
      event.deltaX,
      event.deltaY,
      threshold,
      unit
    )
  }

  #handleTouchStart = (event: TouchEvent): void => {
    if (this.state.normalFlow || this.props.automaticScrolling === false) return
    if (
      event.defaultPrevented ||
      event.touches.length !== 1 ||
      !this.#ownsInputTarget(event.target) ||
      this.#isNativeInteraction(event.target)
    ) {
      this.#touchStart = null
      return
    }
    this.#touchStart = {
      x: event.touches[0].clientX,
      y: event.touches[0].clientY
    }
    this.#touchHandled = false
  }

  #handleTouchMove = (event: TouchEvent): void => {
    if (event.touches.length !== 1 || !this.#touchStart) return
    const touch = event.touches[0]
    this.#handleGesture(
      event,
      'touch',
      this.#touchStart.x - touch.clientX,
      this.#touchStart.y - touch.clientY,
      this.props.touchThreshold ?? 10
    )
  }

  #handleGesture(
    event: WheelEvent | TouchEvent,
    trigger: 'wheel' | 'touch',
    deltaX: number,
    deltaY: number,
    threshold: number,
    unit = 1
  ): void {
    if (
      this.state.normalFlow ||
      this.props.automaticScrolling === false ||
      event.defaultPrevented ||
      !event.cancelable ||
      deltaY === 0 ||
      Math.abs(deltaX) > Math.abs(deltaY) ||
      this.#pages === 0 ||
      !this.#ownsInputTarget(event.target) ||
      this.#isNativeInteraction(event.target) ||
      this.#canScrollWithin(event.target, deltaY)
    ) {
      return
    }

    if (this.#scrollLocker !== null || !this.state.scrollAgain) {
      event.preventDefault()
      return
    }

    const nextPage = this.#getActivePageIndex() + (deltaY > 0 ? 1 : -1)
    if (nextPage < 0 || nextPage >= this.#pages) return

    if (
      Math.abs(deltaY) * unit < threshold ||
      (trigger === 'touch' && this.#touchHandled)
    ) {
      event.preventDefault()
      return
    }

    if (this.#requestPageChange(nextPage, trigger)) {
      if (trigger === 'touch') this.#touchHandled = true
      event.preventDefault()
    }
  }

  #resetInput(): void {
    if (this.#scrollLocker !== null) {
      clearTimeout(this.#scrollLocker)
      this.#scrollLocker = null
    }
    this.#handleTouchEnd()
  }

  #handleTouchEnd = (): void => {
    this.#touchStart = null
    this.#touchHandled = false
  }

  #handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    this.props.onKeyDown?.(event)
    if (
      event.defaultPrevented ||
      !event.cancelable ||
      this.state.normalFlow ||
      event.target !== event.currentTarget ||
      document.activeElement !== event.currentTarget ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    ) {
      return
    }

    let direction = 0
    if (event.key === 'ArrowDown' || event.key === 'PageDown') direction = 1
    if (event.key === 'ArrowUp' || event.key === 'PageUp') direction = -1
    if (direction === 0) return

    const nextPage = this.#getActivePageIndex() + direction
    if (nextPage < 0 || nextPage >= this.#pages) return

    if (this.#scrollLocker !== null || !this.state.scrollAgain) {
      event.preventDefault()
      return
    }

    if (this.#requestPageChange(nextPage, 'keyboard')) {
      event.preventDefault()
    }
  }

  #tracksNativeScroll(): boolean {
    return (
      !!this.props.keyboardNavigation ||
      this.props.automaticScrolling === false ||
      this.state.normalFlow
    )
  }

  #handleScroll = (): void => {
    if (this.#scrollAnimationFrame !== null) return

    const currentHash = window.location.hash
    if (currentHash !== this.#lastObservedHash) {
      this.#lastObservedHash = currentHash
      const hashPageIndex = this.#getPageIndexFromHash()
      if (
        hashPageIndex !== null &&
        hashPageIndex !== this.#getActivePageIndex()
      ) {
        this.#navigateToLocationHash()
        return
      }
    }

    if (this.#resizeScrollTop !== null) {
      if (this.#scrollY() === this.#resizeScrollTop) return
      this.#resizeScrollTop = null
    }

    const { scrollPos, scrollAgain } = this.state
    const pageIndex = this.#getActivePageIndex()
    if (this.#tracksNativeScroll()) {
      if (this.#pages === 0) return
      const currentPos = this.#scrollPosition()
      const nextPage = pageAtScroll(
        this.#pages,
        this.#scrollY(),
        this.state.normalFlow,
        this.#pageTop
      )
      if (nextPage !== pageIndex) {
        this.#requestPageChange(nextPage, 'scroll', false)
      }
      if (currentPos !== scrollPos) {
        this.setState({ scrollPos: currentPos })
      }
      return
    }

    if (scrollAgain) {
      const currentPos = this.#scrollPosition()
      const direction = Math.sign(scrollPos - currentPos)
      if (direction) this.#requestPageChange(pageIndex + direction, 'scroll')
    } else {
      this.#scrollWindowTo(this.#pageTop(pageIndex))
    }
  }

  #configureViewport(): void {
    this.#viewportObserver?.disconnect()
    this.#viewportObserver = undefined
    const root = this.#scrollerRef.current
    if (!root) return
    if (!this.#container) {
      if (
        !this.props.dynamicViewport ||
        !window.CSS?.supports?.('height', '100dvh')
      ) {
        root.style.removeProperty('--rfps-viewport-height')
        return
      }
      root.style.setProperty('--rfps-viewport-height', '100dvh')
      if (!this.props.realignOnResize) return
    }
    if (typeof ResizeObserver !== 'undefined') {
      this.#viewportObserver = new ResizeObserver(this.#handleResize)
      this.#viewportObserver.observe(root)
    }
  }

  #handleResize = (): void => {
    const normalFlow = this.#shouldUseNormalFlow()
    if (normalFlow !== this.state.normalFlow) {
      this.#setNormalFlow(normalFlow)
      return
    }

    const height = this.#measurePageHeight()
    const previousHeight = this.#pageHeight
    this.#pageHeight = height
    if (
      !this.props.realignOnResize ||
      this.state.normalFlow ||
      height <= 0 ||
      height === previousHeight ||
      this.#pages === 0
    ) {
      return
    }

    this.#cancelScrollAnimation()
    this.#scrollInstantly(this.#pageTop(this.#getActivePageIndex()))
    this.#resizeScrollTop = this.#scrollY()
    this.setState({ scrollPos: this.#scrollPosition() })
  }

  #shouldUseNormalFlow(): boolean {
    if (this.props.responsiveMode === 'flow') return true
    if (this.props.responsiveMode !== 'breakpoint') return false
    return (
      (this.#container?.clientWidth ?? window.innerWidth) <=
      (this.props.responsiveBreakpoint ?? 768)
    )
  }

  #setNormalFlow(normalFlow: boolean, onSettled?: () => void): void {
    const pageIndex = Math.min(
      this.#getActivePageIndex(),
      Math.max(0, this.#pages - 1)
    )
    this.#resetInput()

    const stateUpdate = { normalFlow, scrollAgain: true }
    const onLayoutSettled = (): void => {
      this.#pageHeight = this.#measurePageHeight()
      if (this.#pages === 0) {
        onSettled?.()
        return
      }
      const top = this.#pageTop(pageIndex)
      this.#cancelScrollAnimation()
      this.#scrollInstantly(top)
      this.#resizeScrollTop = this.#scrollY()
      this.setState(
        {
          scrollPos: this.#scrollPosition()
        },
        onSettled
      )
    }

    if (this.props.pageIndex === undefined) {
      this.setState({ ...stateUpdate, pageIndex }, onLayoutSettled)
    } else {
      this.setState(stateUpdate, onLayoutSettled)
    }
  }

  #cancelScrollAnimation(unmounting = false): void {
    this.#pendingTransition = null
    if (this.#scrollAnimationFrame !== null) {
      window.cancelAnimationFrame(this.#scrollAnimationFrame)
      this.#scrollAnimationFrame = null
      if (!unmounting) this.setState({ isTransitioning: false })
    }
  }

  #endTransition(event?: PageChangeEvent): void {
    if (
      !event ||
      event !== this.#pendingTransition ||
      this.#scrollAnimationFrame !== null
    )
      return
    this.#pendingTransition = null
    this.props.onTransitionEnd?.(event)
  }

  #scrollWindowTo(top: number, event?: PageChangeEvent): void {
    this.#cancelScrollAnimation()
    this.#pendingTransition = event ?? null
    const prefersReducedMotion =
      this.props.respectReducedMotion &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = this.props.scrollDuration

    if (duration !== undefined && duration > 0 && !prefersReducedMotion) {
      const start = this.#scrollY()
      if (start === top) return
      const startTime = window.performance.now()
      const animate = (time: number): void => {
        const progress = Math.min((time - startTime) / duration, 1)
        this.#scrollInstantly(start + (top - start) * progress * (2 - progress))
        if (progress < 1) {
          this.#scrollAnimationFrame = window.requestAnimationFrame(animate)
        } else {
          this.#scrollAnimationFrame = null
          this.#resizeScrollTop = this.#scrollY()
          this.setState(
            {
              isTransitioning: false,
              scrollPos: this.#scrollPosition()
            },
            () => this.#endTransition(event)
          )
        }
      }
      this.#scrollAnimationFrame = window.requestAnimationFrame(animate)
      this.setState({ isTransitioning: true })
    } else if (prefersReducedMotion || duration === 0) {
      this.#scrollInstantly(top)
    } else {
      this.#target.scrollTo(0, top)
    }
  }

  #pageTop = (pageIndex: number): number => {
    const scroller = this.#scrollerRef.current
    const page = scroller?.children.item(pageIndex)
    if (!scroller || !page) throw new Error(`Missing page ${pageIndex}`)
    if (this.#container) return (page as HTMLElement).offsetTop
    const pageRect = page.getBoundingClientRect()
    if (pageRect.height > 0) return pageRect.top + this.#scrollY()
    return (
      scroller.getBoundingClientRect().top +
      this.#scrollY() +
      this.#measurePageHeight() * pageIndex
    )
  }

  #measurePageHeight(): number {
    const firstPage = this.#scrollerRef.current?.children.item(0)
    return (
      firstPage?.getBoundingClientRect().height ||
      (this.#container?.clientHeight ?? window.innerHeight)
    )
  }

  #commitPageChange = (event: PageChangeEvent, align: boolean): void => {
    if (event.previousIndex === event.nextIndex) return

    if (align) {
      this.#scrollWindowTo(this.#pageTop(event.nextIndex), event)
      if (this.#scrollLocker !== null) clearTimeout(this.#scrollLocker)
      this.#scrollLocker = setTimeout(() => {
        this.setState({ scrollAgain: true })
        this.#scrollLocker = null
      }, this.props.scrollLockDuration ?? 1000)
    }

    const stateUpdate = {
      scrollPos: this.#scrollPosition(),
      scrollAgain: align ? false : this.state.scrollAgain
    }
    if (this.props.pageIndex === undefined) {
      this.setState({ ...stateUpdate, pageIndex: event.nextIndex }, () =>
        this.#finishPageChange(event)
      )
    } else {
      this.setState(stateUpdate, () => this.#finishPageChange(event, false))
    }
  }

  #finishPageChange(event: PageChangeEvent, notifyIndex = true): void {
    if (event.trigger !== 'history') {
      this.#lastLocationPageChange = null
      const sectionId = this.props.sectionIds?.[event.nextIndex]
      if (this.props.syncHash && sectionId !== undefined) {
        const hash = `#${encodeURIComponent(sectionId)}`
        if (window.location.hash !== hash) {
          window.history.pushState(window.history.state, '', hash)
        }
        this.#lastObservedHash = window.location.hash
      }
    }
    if (this.props.focusOnPageChange || this.props.announcePageChanges) {
      this.#notifyPageChange(event)
    }
    if (notifyIndex) this.props.onPageIndexChange?.(event.nextIndex, event)
    this.props.onAfterPageChange?.(event)
    this.#endTransition(event)
  }

  #requestPageChange(
    pageIndex: number,
    trigger: PageChangeTrigger,
    align = true
  ): boolean {
    return this.#navigation.request(
      this.props,
      this.#pages,
      {
        previousIndex: this.#getActivePageIndex(),
        nextIndex: pageIndex,
        trigger
      },
      align,
      this.#commitPageChange
    )
  }

  public getCurrentPage = (): number =>
    this.#pages ? this.#getActivePageIndex() : -1

  public getTotalPages = (): number => this.#pages

  public goToPage = (index: number): boolean =>
    this.#requestPageChange(index, 'imperative')

  #navigateToPage = (index: number): boolean => {
    if (
      isPageIndex(index, this.#pages) &&
      index === this.#getActivePageIndex()
    ) {
      this.#scrollWindowTo(this.#pageTop(index))
      return true
    }

    return this.#requestPageChange(index, 'navigation')
  }

  #notifyPageChange({ trigger, nextIndex }: PageChangeEvent): void {
    if (nextIndex !== this.getCurrentPage()) return
    const page = this.#scrollerRef.current?.children[nextIndex]
    const previousFocus = document.activeElement
    if (
      this.props.focusOnPageChange &&
      (trigger === 'navigation' || trigger === 'imperative') &&
      page instanceof HTMLElement
    ) {
      page.focus({ preventScroll: true })
    }
    // Only a new focus event announces the group name.
    const status = this.#status.current
    if (status) {
      status.textContent =
        page !== previousFocus && page === document.activeElement
          ? ''
          : this.#pageLabel(nextIndex, this.#pages)
    }
  }

  #pageLabel(index: number, total: number): string {
    return (
      this.props.getPageLabel?.(index + 1, total)?.trim() ||
      `Page ${index + 1} of ${total}`
    )
  }

  #renderChildren(): React.ReactNode[] {
    const childElements: React.ReactNode[] = []
    const navButtons: NonNullable<PageNavProps['navButtons']> = []
    let pageIndicator: React.ReactElement<PageIndicatorProps> | undefined
    let pageNav: React.ReactElement<PageNavProps> | undefined
    const viewportHeight = this.props.scrollContainer
      ? '100%'
      : this.props.dynamicViewport
        ? 'var(--rfps-viewport-height, 100vh)'
        : '100vh'
    const items = getValidChildren(this.props.children)
    const total = this.props.focusOnPageChange
      ? items.filter((child) => child.type === Page).length
      : 0
    let pageCount = 0

    items.forEach((child) => {
      if (child.type === Page) {
        const page = child as React.ReactElement<PageProps>
        const navItem = page.props.pageNav?.[pageCount]
        if (navItem?.title) {
          navButtons.push({
            index: pageCount,
            title: navItem.title,
            className: navItem.className || null,
            style: navItem.style || {}
          })
        }

        childElements.push(
          React.cloneElement(page, {
            viewportHeight,
            focusLabel: total ? this.#pageLabel(pageCount, total) : undefined,
            normalFlow: this.state.normalFlow
          })
        )
        pageCount++
      } else if (child.type === PageIndicator) {
        pageIndicator = child as React.ReactElement<PageIndicatorProps>
      } else if (child.type === PageNav) {
        pageNav = child as React.ReactElement<PageNavProps>
      }
    })

    this.#pages = pageCount

    if (pageIndicator) {
      childElements.push(
        React.cloneElement(pageIndicator, {
          viewportHeight,
          pageCount: this.#pages,
          activePage: this.#getActivePageIndex(),
          goToPage: this.#navigateToPage
        })
      )
    }

    if (pageNav) {
      childElements.push(
        React.cloneElement(pageNav, {
          goToPage: this.#navigateToPage,
          navButtons,
          activePage: this.#getActivePageIndex()
        })
      )
    }

    return childElements
  }

  render(): React.ReactElement {
    const {
      navigationHandle,
      scrollLockDuration,
      scrollDuration,
      wheelThreshold,
      touchThreshold,
      responsiveMode,
      responsiveBreakpoint,
      pageIndex,
      initialPageIndex,
      sectionIds,
      syncHash,
      keyboardNavigation,
      onKeyDown,
      className,
      style,
      role,
      tabIndex,
      'aria-label': label
    } = this.props
    validateRange('wheelThreshold', wheelThreshold)
    validateRange('touchThreshold', touchThreshold)
    validateRange('scrollLockDuration', scrollLockDuration, 2147483647)
    validateRange('scrollDuration', scrollDuration, 2147483647)
    if (
      responsiveMode !== undefined &&
      responsiveMode !== 'fullpage' &&
      responsiveMode !== 'flow' &&
      responsiveMode !== 'breakpoint'
    ) {
      throw new TypeError('Invalid responsiveMode')
    }
    validateRange('responsiveBreakpoint', responsiveBreakpoint)

    if (pageIndex !== undefined && initialPageIndex !== undefined) {
      throw new TypeError('Choose pageIndex or initialPageIndex')
    }

    const children = this.#renderChildren()
    const initialIndex = pageIndex ?? initialPageIndex ?? 0
    if (!isPageIndex(initialIndex, Math.max(1, this.#pages))) {
      throw new RangeError(`Invalid page index ${initialIndex}`)
    }
    if (syncHash && sectionIds === undefined) {
      throw new TypeError('syncHash requires sectionIds')
    }
    if (sectionIds !== undefined) {
      if (!Array.isArray(sectionIds)) {
        throw new TypeError('sectionIds must be an array')
      }
      if (sectionIds.length !== this.#pages) {
        throw new RangeError(`Expected ${this.#pages} sectionIds`)
      }
      const uniqueIds = new Set<string>()
      for (const sectionId of sectionIds) {
        if (
          typeof sectionId !== 'string' ||
          sectionId.length === 0 ||
          /\s/.test(sectionId)
        ) {
          throw new TypeError('Invalid sectionId: empty or whitespace')
        }
        if (uniqueIds.has(sectionId)) {
          throw new TypeError('Duplicate sectionId')
        }
        uniqueIds.add(sectionId)
      }
    }

    const controls = this.props.scrollContainer
      ? children.splice(this.#pages)
      : null
    const viewport = (
      <div
        className={className}
        style={style}
        role={role}
        tabIndex={tabIndex}
        aria-label={label}
        ref={this.#scrollerRef}
        onKeyDown={keyboardNavigation ? this.#handleKeyDown : onKeyDown}
      >
        {navigationHandle ? (
          <FullPageProvider
            commands={navigationHandle}
            pageIndex={this.getCurrentPage()}
            totalPages={this.#pages}
            isTransitioning={this.state.isTransitioning}
          >
            {children}
          </FullPageProvider>
        ) : (
          children
        )}
        {this.props.announcePageChanges && (
          <span
            key={this.#pages}
            ref={this.#status}
            role='status'
            aria-atomic='true'
            style={{
              position: 'fixed',
              width: 1,
              height: 1,
              overflow: 'hidden',
              clipPath: 'inset(50%)'
            }}
          />
        )}
      </div>
    )
    return controls ? (
      <div style={{ position: 'relative', height: '100%' }}>
        {viewport}
        {controls}
      </div>
    ) : (
      viewport
    )
  }
}
