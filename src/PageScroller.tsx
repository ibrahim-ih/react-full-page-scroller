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
    onScrollProgress?: (progress: number) => void
    scrollDuration?: number
    horizontal?: boolean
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
  pageIndex: number
  isTransitioning: boolean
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
  #progress?: number
  #scrollPos = 0
  #pageSize = 0
  #alignedOffset: number | null = null
  readonly #navigation = createNavigationEngine()
  #lastObservedHash: string | null = null
  #lastLocationPageChange: { hash: string; pageIndex: number } | null = null
  #historyFallbackPageIndex =
    this.props.pageIndex ?? this.props.initialPageIndex ?? 0

  state: PageScrollerState = {
    pageIndex: this.props.initialPageIndex ?? 0,
    isTransitioning: false,
    normalFlow: this.props.responsiveMode === 'flow'
  }

  get #local() {
    return this.props.scrollContainer || this.props.horizontal
  }

  get #horizontal() {
    return this.props.horizontal && !this.state.normalFlow
  }

  get #container() {
    return this.#local ? this.#scrollerRef.current : null
  }

  #scrollOffset() {
    return (
      this.#container?.[this.#horizontal ? 'scrollLeft' : 'scrollTop'] ??
      window.scrollY
    )
  }

  #scrollPosition() {
    return this.#container
      ? -this.#scrollOffset()
      : document.body.getBoundingClientRect().top
  }

  get #target() {
    return this.#container ?? window
  }

  #scrollInstantly(offset: number) {
    this.#target.scrollTo({
      left: this.#horizontal ? offset : 0,
      top: this.#horizontal ? 0 : offset,
      behavior: 'instant'
    })
  }

  componentDidMount(): void {
    if (this.#container || this.props.dynamicViewport) this.#configureViewport()
    this.#pageSize = this.#measurePageSize()
    this.#listen('addEventListener')
    this.#updateHistoryListeners({}, this.props)
    this.#lastObservedHash = window.location.hash
    const normalFlow = this.#shouldUseNormalFlow()
    if (normalFlow !== this.state.normalFlow) {
      this.#setNormalFlow(normalFlow, this.#initializePageFromLocation)
    } else {
      this.#initializePageFromLocation()
    }
    this.#reportProgress()
  }

  componentDidUpdate(previousProps: PageScrollerProps): void {
    const { props } = this
    this.#updateHistoryListeners(previousProps, props)
    const childrenChanged = previousProps.children !== props.children
    this.#reportProgress()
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

    // Valid section IDs cannot contain whitespace.
    const sectionIdsChanged =
      previousProps.sectionIds?.join(' ') !== props.sectionIds?.join(' ')
    if (sectionIdsChanged && this.#navigateToLocationHash()) {
      return
    }

    const trackScroll =
      disabledAutomaticScrolling ||
      (props.keyboardNavigation &&
        !previousProps.keyboardNavigation &&
        this.#pages > 0 &&
        this.#measurePageSize() > 0)
    if (props.pageIndex === undefined) {
      const previousIndex = this.state.pageIndex
      let nextIndex = Math.min(previousIndex, Math.max(0, this.#pages - 1))
      const preserve =
        props.preserveActivePage && this.#pages && childrenChanged
      if (preserve) {
        const key = pagesOf(previousProps.children)[previousIndex]?.key
        if (key != null) {
          const match = pagesOf(props.children).findIndex(
            (page) => page.key === key
          )
          if (match >= 0) nextIndex = match
        }
      }
      if (nextIndex !== previousIndex) {
        const change: PageChangeEvent = {
          previousIndex,
          nextIndex,
          trigger: 'children'
        }
        props.onBeforePageChange?.(change)
        this.#cancelScrollAnimation()
        if (preserve) {
          this.#scrollInstantly(this.#pageOffset(nextIndex))
          this.#recordPosition()
        }
        // eslint-disable-next-line @eslint-react/no-set-state-in-component-did-update
        this.setState({ pageIndex: nextIndex }, () => {
          if (trackScroll) this.#handleScroll()
          this.#finishPageChange(change)
        })
        return
      }
    }
    if (trackScroll) this.#handleScroll()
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
    if (!!previous.sectionIds !== !!next.sectionIds) {
      window[next.sectionIds ? 'addEventListener' : 'removeEventListener'](
        'hashchange',
        this.#handleHistory
      )
    }
    if (!!previous.syncHash !== !!next.syncHash) {
      window[next.syncHash ? 'addEventListener' : 'removeEventListener'](
        'popstate',
        this.#handleHistory
      )
    }
  }

  #getPageIndexFromHash(): number | null {
    try {
      const index =
        this.props.sectionIds?.indexOf(
          decodeURIComponent(window.location.hash.slice(1))
        ) ?? -1
      return index < 0 ? null : index
    } catch {
      return null
    }
  }

  #navigateToLocationHash(pageIndex = this.#getPageIndexFromHash()): boolean {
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

  #handleHistory = (event: Event): void => {
    this.#lastObservedHash = window.location.hash
    if (event.type === 'popstate' && !this.#lastObservedHash) {
      const fallbackPageIndex = Math.min(
        this.#historyFallbackPageIndex,
        Math.max(0, this.#pages - 1)
      )
      this.#lastLocationPageChange = null
      this.#requestPageChange(fallbackPageIndex, 'history')
    } else this.#navigateToLocationHash()
  }

  #initializePageFromLocation = (): void => {
    const activePageIndex = this.#getActivePageIndex()
    const hashPageIndex = this.#getPageIndexFromHash()
    if (hashPageIndex !== null && hashPageIndex !== activePageIndex) {
      if (this.props.pageIndex === undefined) {
        this.setState({ pageIndex: hashPageIndex }, () => {
          this.#scrollToOffset(this.#pageOffset(hashPageIndex))
        })
      } else {
        this.#navigateToLocationHash(hashPageIndex)
      }
      return
    }

    if (activePageIndex > 0 && this.#pages > 0) {
      this.#scrollToOffset(this.#pageOffset(activePageIndex))
    } else if (this.#tracksNativeScroll()) {
      this.#handleScroll()
    }
  }

  #canScrollWithin(
    target: EventTarget | null,
    delta: number,
    horizontal: boolean
  ): boolean {
    let element = target instanceof Element ? target : null
    while (
      element &&
      element !== this.#container &&
      element !== document.body &&
      element !== document.documentElement
    ) {
      const overflow =
        window.getComputedStyle(element)[horizontal ? 'overflowX' : 'overflowY']
      const size = horizontal ? element.clientWidth : element.clientHeight
      const extent = horizontal ? element.scrollWidth : element.scrollHeight
      const offset = horizontal ? element.scrollLeft : element.scrollTop
      if (
        (overflow === 'auto' ||
          overflow === 'scroll' ||
          overflow === 'overlay') &&
        extent > size &&
        (delta < 0 ? offset > 0 : offset + size < extent - 1)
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
    const unit = mode === 1 ? 16 : mode === 2 ? this.#viewportSize() : 1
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
    // A vertical wheel can advance slides after nested content reaches its edge.
    const horizontal =
      !!this.#horizontal &&
      (trigger === 'touch' || Math.abs(deltaX) > Math.abs(deltaY))
    const delta = horizontal ? deltaX : deltaY
    const cross = horizontal ? deltaY : deltaX
    if (
      this.state.normalFlow ||
      this.props.automaticScrolling === false ||
      event.defaultPrevented ||
      !event.cancelable ||
      delta === 0 ||
      Math.abs(cross) > Math.abs(delta) ||
      this.#pages === 0 ||
      !this.#ownsInputTarget(event.target) ||
      this.#isNativeInteraction(event.target) ||
      this.#canScrollWithin(event.target, delta, horizontal)
    ) {
      return
    }

    if (this.#scrollLocker !== null) {
      event.preventDefault()
      return
    }

    const nextPage = this.#getActivePageIndex() + (delta > 0 ? 1 : -1)
    if (!isPageIndex(nextPage, this.#pages)) return

    if (
      Math.abs(delta) * unit < threshold ||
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
    if (
      event.key === (this.#horizontal ? 'ArrowRight' : 'ArrowDown') ||
      event.key === 'PageDown'
    )
      direction = 1
    if (
      event.key === (this.#horizontal ? 'ArrowLeft' : 'ArrowUp') ||
      event.key === 'PageUp'
    )
      direction = -1
    if (direction === 0) return

    const nextPage = this.#getActivePageIndex() + direction
    if (!isPageIndex(nextPage, this.#pages)) return

    if (this.#scrollLocker !== null) {
      event.preventDefault()
      return
    }

    if (this.#requestPageChange(nextPage, 'keyboard')) {
      event.preventDefault()
    }
  }

  #tracksNativeScroll(): boolean {
    return (
      !!this.#horizontal ||
      !!this.props.keyboardNavigation ||
      this.props.automaticScrolling === false ||
      this.state.normalFlow
    )
  }

  #reportProgress() {
    const { onScrollProgress } = this.props
    if (!onScrollProgress) {
      this.#progress = undefined
      return
    }
    let progress = 0
    if (this.#pages > 1) {
      const start = this.#pageOffset(0)
      const range = this.#pageOffset(this.#pages - 1) - start
      if (range > 0)
        progress = Math.min(
          1,
          Math.max(0, (this.#scrollOffset() - start) / range)
        )
    }
    if (progress !== this.#progress) {
      this.#progress = progress
      onScrollProgress(progress)
    }
  }

  #handleScroll = (): void => {
    this.#reportProgress()
    if (this.#scrollAnimationFrame !== null) return

    const currentHash = window.location.hash
    if (currentHash !== this.#lastObservedHash) {
      this.#lastObservedHash = currentHash
      const hashPageIndex = this.#getPageIndexFromHash()
      if (
        hashPageIndex !== null &&
        hashPageIndex !== this.#getActivePageIndex()
      ) {
        this.#navigateToLocationHash(hashPageIndex)
        return
      }
    }

    if (this.#alignedOffset !== null) {
      if (this.#scrollOffset() === this.#alignedOffset) return
      this.#alignedOffset = null
    }

    const pageIndex = this.#getActivePageIndex()
    if (this.#tracksNativeScroll()) {
      if (this.#pages === 0) return
      this.#scrollPos = this.#scrollPosition()
      const nextPage = pageAtScroll(
        this.#pages,
        this.#scrollOffset(),
        this.state.normalFlow,
        this.#pageOffset
      )
      if (nextPage !== pageIndex) {
        this.#requestPageChange(nextPage, 'scroll', false)
      }
      return
    }

    if (this.#scrollLocker === null) {
      const currentPos = this.#scrollPosition()
      const direction = Math.sign(this.#scrollPos - currentPos)
      if (direction) this.#requestPageChange(pageIndex + direction, 'scroll')
    } else {
      this.#scrollToOffset(this.#pageOffset(pageIndex))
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

    const size = this.#measurePageSize()
    const previousSize = this.#pageSize
    this.#pageSize = size
    if (
      !this.props.realignOnResize ||
      this.state.normalFlow ||
      size <= 0 ||
      size === previousSize ||
      this.#pages === 0
    ) {
      this.#reportProgress()
      return
    }

    this.#cancelScrollAnimation()
    this.#scrollInstantly(this.#pageOffset(this.#getActivePageIndex()))
    this.#recordPosition()
  }

  #recordPosition() {
    this.#reportProgress()
    this.#alignedOffset = this.#scrollOffset()
    this.#scrollPos = this.#scrollPosition()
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

    const onLayoutSettled = (): void => {
      this.#pageSize = this.#measurePageSize()
      if (this.#pages === 0) {
        onSettled?.()
        return
      }
      const top = this.#pageOffset(pageIndex)
      this.#cancelScrollAnimation()
      this.#scrollInstantly(top)
      this.#recordPosition()
      onSettled?.()
    }

    this.setState(
      {
        normalFlow,
        pageIndex:
          this.props.pageIndex === undefined ? pageIndex : this.state.pageIndex
      },
      onLayoutSettled
    )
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

  #scrollToOffset(offset: number, event?: PageChangeEvent): void {
    this.#cancelScrollAnimation()
    this.#pendingTransition = event ?? null
    // Chromium can dispatch the resulting scroll before React commits the new index.
    this.#alignedOffset = offset
    const prefersReducedMotion =
      this.props.respectReducedMotion &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = this.props.scrollDuration

    if (duration !== undefined && duration > 0 && !prefersReducedMotion) {
      const start = this.#scrollOffset()
      if (start === offset) return
      const startTime = window.performance.now()
      const animate = (time: number): void => {
        const progress = Math.min((time - startTime) / duration, 1)
        this.#scrollInstantly(
          start + (offset - start) * progress * (2 - progress)
        )
        if (progress < 1) {
          this.#scrollAnimationFrame = window.requestAnimationFrame(animate)
        } else {
          this.#scrollAnimationFrame = null
          this.#recordPosition()
          this.setState(
            {
              isTransitioning: false
            },
            () => this.#endTransition(event)
          )
        }
      }
      this.#scrollAnimationFrame = window.requestAnimationFrame(animate)
      this.setState({ isTransitioning: true })
    } else if (this.#horizontal || prefersReducedMotion || duration === 0) {
      this.#scrollInstantly(offset)
    } else {
      this.#target.scrollTo(0, offset)
    }
  }

  #pageOffset = (pageIndex: number): number => {
    const scroller = this.#scrollerRef.current
    const page = scroller?.children.item(pageIndex)
    if (!scroller || !page) throw new Error(`Missing page ${pageIndex}`)
    if (this.#container)
      return (page as HTMLElement)[
        this.#horizontal ? 'offsetLeft' : 'offsetTop'
      ]
    const pageRect = page.getBoundingClientRect()
    if (pageRect.height > 0) return pageRect.top + this.#scrollOffset()
    return (
      scroller.getBoundingClientRect().top +
      this.#scrollOffset() +
      this.#measurePageSize() * pageIndex
    )
  }

  #viewportSize() {
    return (
      this.#container?.[this.#horizontal ? 'clientWidth' : 'clientHeight'] ??
      window.innerHeight
    )
  }

  #measurePageSize(): number {
    if (this.#horizontal) return this.#viewportSize()
    const firstPage = this.#scrollerRef.current?.children.item(0)
    return firstPage?.getBoundingClientRect().height || this.#viewportSize()
  }

  #commitPageChange = (event: PageChangeEvent, align: boolean): void => {
    if (event.previousIndex === event.nextIndex) return

    if (align) {
      this.#scrollToOffset(this.#pageOffset(event.nextIndex), event)
      if (this.#scrollLocker !== null) clearTimeout(this.#scrollLocker)
      this.#scrollLocker = setTimeout(() => {
        this.#scrollLocker = null
      }, this.props.scrollLockDuration ?? 1000)
    }

    const notify = this.props.pageIndex === undefined
    this.#scrollPos = this.#scrollPosition()
    this.setState(
      {
        pageIndex: notify ? event.nextIndex : this.state.pageIndex
      },
      () => this.#finishPageChange(event, notify)
    )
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
    if (this.props.focusOnPageChange || this.props.announcePageChanges)
      this.#notifyPageChange(event)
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
      this.#scrollToOffset(this.#pageOffset(index))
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
    const viewportHeight = this.#local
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
            style: this.#horizontal
              ? { flex: '0 0 100%', ...page.props.style }
              : page.props.style,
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

    const navigation = {
      activePage: this.#getActivePageIndex(),
      goToPage: this.#navigateToPage
    }
    if (pageIndicator)
      childElements.push(
        React.cloneElement(pageIndicator, {
          ...navigation,
          viewportHeight,
          pageCount
        })
      )
    if (pageNav)
      childElements.push(
        React.cloneElement(pageNav, { ...navigation, navButtons })
      )

    return childElements
  }

  render(): React.ReactElement {
    const {
      navigationHandle,
      responsiveMode,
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
    for (const name of [
      'wheelThreshold',
      'touchThreshold',
      'responsiveBreakpoint',
      'scrollLockDuration',
      'scrollDuration'
    ] as const) {
      const value = this.props[name]
      const max =
        name === 'scrollDuration' || name === 'scrollLockDuration'
          ? 2147483647
          : Infinity
      if (
        value !== undefined &&
        (!Number.isFinite(value) || value < 0 || value > max)
      ) {
        throw new RangeError(`Invalid ${name}`)
      }
    }
    if (
      responsiveMode !== undefined &&
      !['fullpage', 'flow', 'breakpoint'].includes(responsiveMode)
    ) {
      throw new TypeError('Invalid responsiveMode')
    }

    if (pageIndex !== undefined && initialPageIndex !== undefined) {
      throw new TypeError('Conflicting page indices')
    }

    const children = this.#renderChildren()
    const initialIndex = pageIndex ?? initialPageIndex ?? 0
    if (!isPageIndex(initialIndex, Math.max(1, this.#pages))) {
      throw new RangeError('Invalid pageIndex')
    }
    if (syncHash || sectionIds !== undefined) {
      if (!Array.isArray(sectionIds)) throw new TypeError('Invalid sectionIds')
      if (sectionIds.length !== this.#pages) {
        throw new RangeError(`Expected ${this.#pages} sectionIds`)
      }
      const ids = new Set<string>()
      for (const id of sectionIds) {
        if (typeof id !== 'string' || !/^\S+$/.test(id) || ids.has(id))
          throw new TypeError('Invalid sectionIds')
        ids.add(id)
      }
    }

    const controls = this.#local ? children.splice(this.#pages) : null
    const viewport = (
      <div
        className={className}
        style={
          this.#horizontal
            ? {
                ...style,
                display: 'flex',
                overflowY: 'hidden',
                overflowX: 'auto',
                overscrollBehaviorX: 'contain'
              }
            : style
        }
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
      <div
        style={{
          position: 'relative',
          height: this.props.scrollContainer ? '100%' : '100vh'
        }}
      >
        {viewport}
        {controls}
      </div>
    ) : (
      viewport
    )
  }
}
