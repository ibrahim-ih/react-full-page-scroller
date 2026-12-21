import React from 'react'
import Page from './Page'
import PageIndicator, { PageIndicatorProps } from './PageIndicator'
import PageNav, { PageNavProps } from './PageNav'
import { getValidChildren } from './helper'
import type { PageProps } from './Page'
import type {
  PageChangeEvent,
  PageChangeTrigger,
  PageIndexChangeHandler,
  ResponsiveMode
} from './types'

type PageScrollerProps = React.HTMLAttributes<HTMLDivElement> & {
  scrollLockDuration?: number
  scrollDuration?: number
  automaticScrolling?: boolean
  responsiveMode?: ResponsiveMode
  responsiveBreakpoint?: number
  pageIndex?: number
  initialPageIndex?: number
  sectionIds?: string[]
  syncHash?: boolean
  onPageIndexChange?: PageIndexChangeHandler
  onBeforePageChange?: (event: PageChangeEvent) => boolean | void
  onAfterPageChange?: (event: PageChangeEvent) => void
  preserveActivePage?: boolean
  keyboardNavigation?: boolean
  respectReducedMotion?: boolean
  realignOnResize?: boolean
}

interface PageScrollerState {
  scrollPos: number
  pageIndex: number
  scrollAgain: boolean
  normalFlow: boolean
}

interface PendingControlledChange {
  event: PageChangeEvent
  align: boolean
}

export default class PageScroller extends React.Component<
  PageScrollerProps,
  PageScrollerState
> {
  private pages = 0
  private scrollLocker: ReturnType<typeof setTimeout> | null = null
  private scrollAnimationFrame: number | null = null
  private touchStart: { x: number; y: number } | null = null
  private touchHandled = false
  private scrollerRef = React.createRef<HTMLDivElement>()
  private pageHeight = 0
  private resizeScrollTop: number | null = null
  private notifyingParent = false
  private pendingControlledChange: PendingControlledChange | null = null
  private listeningForHashChanges = false
  private listeningForPopState = false
  private lastObservedHash: string | null = null
  private lastLocationPageChange: { hash: string; pageIndex: number } | null =
    null
  private historyFallbackPageIndex =
    this.props.pageIndex ?? this.props.initialPageIndex ?? 0

  state: PageScrollerState = {
    scrollPos: 0,
    pageIndex: this.props.initialPageIndex ?? 0,
    scrollAgain: true,
    normalFlow: this.props.responsiveMode === 'flow'
  }

  componentDidMount(): void {
    this.pageHeight = this.measurePageHeight()
    window.addEventListener('scroll', this.handleScroll)
    window.addEventListener('resize', this.handleResize)
    window.addEventListener('wheel', this.handleWheel, { passive: false })
    window.addEventListener('touchstart', this.handleTouchStart, {
      passive: true
    })
    window.addEventListener('touchmove', this.handleTouchMove, {
      passive: false
    })
    window.addEventListener('touchend', this.handleTouchEnd)
    window.addEventListener('touchcancel', this.handleTouchEnd)
    this.updateHistoryListeners()
    this.lastObservedHash = window.location.hash
    const normalFlow = this.shouldUseNormalFlow()
    if (normalFlow !== this.state.normalFlow) {
      this.setNormalFlow(normalFlow, this.initializePageFromLocation)
    } else {
      this.initializePageFromLocation()
    }
  }

  componentDidUpdate(previousProps: PageScrollerProps): void {
    this.updateHistoryListeners()

    const disabledAutomaticScrolling =
      this.props.automaticScrolling === false &&
      previousProps.automaticScrolling !== false
    if (disabledAutomaticScrolling) {
      if (this.scrollLocker !== null) {
        clearTimeout(this.scrollLocker)
        this.scrollLocker = null
      }
      this.touchStart = null
      this.touchHandled = false
    }

    const controlledPageIndexChanged =
      this.props.pageIndex !== undefined &&
      this.props.pageIndex !== previousProps.pageIndex
    if (controlledPageIndexChanged) {
      const requestedChange = this.pendingControlledChange
      const change =
        requestedChange?.event.nextIndex === this.props.pageIndex
          ? requestedChange.event
          : {
              previousIndex: previousProps.pageIndex ?? this.state.pageIndex,
              nextIndex: this.props.pageIndex,
              trigger: 'controlled' as const
            }
      this.pendingControlledChange = null
      if (change.trigger === 'controlled') {
        this.props.onBeforePageChange?.(change)
      }
      const commit = (): void => {
        this.commitPageChange(
          change,
          requestedChange?.event === change ? requestedChange.align : true,
          false
        )
      }
      const responsivePropsChanged =
        previousProps.responsiveMode !== this.props.responsiveMode ||
        previousProps.responsiveBreakpoint !== this.props.responsiveBreakpoint
      if (
        responsivePropsChanged &&
        this.state.normalFlow !== this.shouldUseNormalFlow()
      ) {
        this.setNormalFlow(this.shouldUseNormalFlow(), commit)
      } else {
        if (responsivePropsChanged) this.handleResize()
        commit()
      }
      return
    }

    if (
      this.props.pageIndex !== undefined &&
      previousProps.pageIndex === this.props.pageIndex &&
      previousProps.children !== this.props.children &&
      this.pendingControlledChange !== null
    ) {
      this.pendingControlledChange = null
    }

    if (
      previousProps.responsiveMode !== this.props.responsiveMode ||
      previousProps.responsiveBreakpoint !== this.props.responsiveBreakpoint
    ) {
      this.handleResize()
      if (this.state.normalFlow !== this.shouldUseNormalFlow()) return
    }

    const sectionIdsChanged =
      previousProps.sectionIds?.length !== this.props.sectionIds?.length ||
      previousProps.sectionIds?.some(
        (sectionId, index) => sectionId !== this.props.sectionIds?.[index]
      ) === true
    if (sectionIdsChanged && this.navigateToLocationHash()) {
      return
    }

    if (
      this.props.preserveActivePage &&
      this.props.pageIndex === undefined &&
      this.pages > 0 &&
      previousProps.children !== this.props.children
    ) {
      const previousPages = getValidChildren(previousProps.children).filter(
        (child) => child.type === Page
      )
      const currentPages = getValidChildren(this.props.children).filter(
        (child) => child.type === Page
      )
      const activePageIndex = this.getActivePageIndex()
      const activeKey = previousPages[activePageIndex]?.key
      const matchingIndex =
        activeKey == null
          ? -1
          : currentPages.findIndex((page) => page.key === activeKey)
      const nextIndex =
        matchingIndex < 0
          ? Math.min(activePageIndex, this.pages - 1)
          : matchingIndex

      if (nextIndex !== activePageIndex) {
        const change: PageChangeEvent = {
          previousIndex: activePageIndex,
          nextIndex,
          trigger: 'children'
        }
        this.props.onBeforePageChange?.(change)
        this.cancelScrollAnimation()
        window.scrollTo({
          left: 0,
          top: this.pageTop(nextIndex),
          behavior: 'instant'
        })
        this.resizeScrollTop = window.scrollY
        // eslint-disable-next-line @eslint-react/no-set-state-in-component-did-update
        this.setState(
          {
            pageIndex: nextIndex,
            scrollPos: document.body.getBoundingClientRect().top,
            scrollAgain: disabledAutomaticScrolling || this.state.scrollAgain
          },
          () => {
            if (
              disabledAutomaticScrolling ||
              (this.props.keyboardNavigation &&
                !previousProps.keyboardNavigation)
            ) {
              this.handleScroll()
            }
            this.syncPageToHash(change)
            this.props.onPageIndexChange?.(nextIndex, change)
            this.props.onAfterPageChange?.(change)
          }
        )
        return
      }
    }

    if (disabledAutomaticScrolling) {
      if (!this.state.scrollAgain) {
        // eslint-disable-next-line @eslint-react/no-set-state-in-component-did-update
        this.setState({ scrollAgain: true }, this.handleScroll)
      } else {
        this.handleScroll()
      }
      return
    }

    if (
      this.props.keyboardNavigation &&
      !previousProps.keyboardNavigation &&
      this.pages > 0 &&
      this.measurePageHeight() > 0
    ) {
      this.handleScroll()
      return
    }

    const lastPageIndex = Math.max(0, this.pages - 1)
    if (
      this.props.pageIndex === undefined &&
      this.state.pageIndex > lastPageIndex
    ) {
      this.cancelScrollAnimation()
      // The guard prevents an update loop when pages are removed.
      const change: PageChangeEvent = {
        previousIndex: this.state.pageIndex,
        nextIndex: lastPageIndex,
        trigger: 'children'
      }
      this.props.onBeforePageChange?.(change)
      // eslint-disable-next-line @eslint-react/no-set-state-in-component-did-update
      this.setState({ pageIndex: lastPageIndex }, () => {
        this.syncPageToHash(change)
        this.props.onPageIndexChange?.(lastPageIndex, change)
        this.props.onAfterPageChange?.(change)
      })
    }
  }

  componentWillUnmount(): void {
    window.removeEventListener('scroll', this.handleScroll)
    window.removeEventListener('resize', this.handleResize)
    window.removeEventListener('wheel', this.handleWheel)
    window.removeEventListener('touchstart', this.handleTouchStart)
    window.removeEventListener('touchmove', this.handleTouchMove)
    window.removeEventListener('touchend', this.handleTouchEnd)
    window.removeEventListener('touchcancel', this.handleTouchEnd)
    if (this.listeningForHashChanges) {
      window.removeEventListener('hashchange', this.handleHashChange)
      this.listeningForHashChanges = false
    }
    if (this.listeningForPopState) {
      window.removeEventListener('popstate', this.handlePopState)
      this.listeningForPopState = false
    }
    if (this.scrollLocker !== null) {
      clearTimeout(this.scrollLocker)
    }
    this.cancelScrollAnimation()
  }

  private getActivePageIndex = (): number =>
    this.props.pageIndex ?? this.state.pageIndex

  private updateHistoryListeners = (): void => {
    const shouldListenForHashChanges = this.props.sectionIds !== undefined
    const shouldListenForPopState =
      shouldListenForHashChanges && this.props.syncHash === true

    if (shouldListenForHashChanges !== this.listeningForHashChanges) {
      if (shouldListenForHashChanges) {
        window.addEventListener('hashchange', this.handleHashChange)
      } else {
        window.removeEventListener('hashchange', this.handleHashChange)
      }
      this.listeningForHashChanges = shouldListenForHashChanges
    }

    if (shouldListenForPopState !== this.listeningForPopState) {
      if (shouldListenForPopState) {
        window.addEventListener('popstate', this.handlePopState)
      } else {
        window.removeEventListener('popstate', this.handlePopState)
      }
      this.listeningForPopState = shouldListenForPopState
    }
  }

  private getPageIndexFromHash = (): number | null => {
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

  private navigateToLocationHash = (): boolean => {
    const pageIndex = this.getPageIndexFromHash()
    if (pageIndex === null) return false

    const hash = window.location.hash
    if (
      this.lastLocationPageChange?.hash === hash &&
      this.lastLocationPageChange.pageIndex === pageIndex
    ) {
      return false
    }

    this.lastLocationPageChange = { hash, pageIndex }
    this.lastObservedHash = hash
    return this.requestPageChange(pageIndex, 'history')
  }

  private handleHashChange = (): void => {
    this.lastObservedHash = window.location.hash
    this.navigateToLocationHash()
  }

  private handlePopState = (): void => {
    this.lastObservedHash = window.location.hash
    const pageIndex = this.getPageIndexFromHash()
    if (pageIndex !== null) {
      this.navigateToLocationHash()
    } else if (window.location.hash.length === 0) {
      const fallbackPageIndex = Math.min(
        this.historyFallbackPageIndex,
        Math.max(0, this.pages - 1)
      )
      this.lastLocationPageChange = {
        hash: window.location.hash,
        pageIndex: fallbackPageIndex
      }
      this.requestPageChange(fallbackPageIndex, 'history')
    }
  }

  private initializePageFromLocation = (): void => {
    const activePageIndex = this.getActivePageIndex()
    const hashPageIndex = this.getPageIndexFromHash()
    if (hashPageIndex !== null && hashPageIndex !== activePageIndex) {
      if (this.props.pageIndex === undefined) {
        this.setState({ pageIndex: hashPageIndex }, () => {
          this.scrollWindowTo(this.pageTop(hashPageIndex))
        })
      } else {
        this.navigateToLocationHash()
      }
      return
    }

    const initialPageSelected = activePageIndex > 0 && this.pages > 0
    if (initialPageSelected) {
      this.scrollWindowTo(this.pageTop(activePageIndex))
    }
    if (
      this.props.keyboardNavigation ||
      this.props.automaticScrolling === false ||
      this.state.normalFlow
    ) {
      if (!initialPageSelected) this.handleScroll()
    }
  }

  private canScrollWithin = (
    target: EventTarget | null,
    deltaY: number
  ): boolean => {
    let element = target instanceof Element ? target : null
    while (
      element &&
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

  private ownsInputTarget = (target: EventTarget | null): boolean => {
    const scroller = this.scrollerRef.current
    return (
      scroller !== null && target instanceof Node && scroller.contains(target)
    )
  }

  private isNativeInteraction = (target: EventTarget | null): boolean => {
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

  private handleWheel = (event: WheelEvent): void => {
    if (
      this.state.normalFlow ||
      this.props.automaticScrolling === false ||
      event.defaultPrevented ||
      !event.cancelable ||
      event.ctrlKey ||
      event.shiftKey ||
      event.deltaY === 0 ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
      this.pages === 0 ||
      !this.ownsInputTarget(event.target) ||
      this.isNativeInteraction(event.target) ||
      this.canScrollWithin(event.target, event.deltaY)
    ) {
      return
    }

    if (this.scrollLocker !== null || !this.state.scrollAgain) {
      event.preventDefault()
      return
    }

    const nextPage = this.getActivePageIndex() + (event.deltaY > 0 ? 1 : -1)
    if (nextPage < 0 || nextPage >= this.pages) return

    if (this.requestPageChange(nextPage, 'wheel')) {
      event.preventDefault()
    }
  }

  private handleTouchStart = (event: TouchEvent): void => {
    if (this.state.normalFlow || this.props.automaticScrolling === false) return
    if (
      event.defaultPrevented ||
      event.touches.length !== 1 ||
      !this.ownsInputTarget(event.target) ||
      this.isNativeInteraction(event.target)
    ) {
      this.touchStart = null
      return
    }
    this.touchStart = {
      x: event.touches[0].clientX,
      y: event.touches[0].clientY
    }
    this.touchHandled = false
  }

  private handleTouchMove = (event: TouchEvent): void => {
    if (
      this.state.normalFlow ||
      this.props.automaticScrolling === false ||
      event.defaultPrevented ||
      !event.cancelable ||
      event.touches.length !== 1 ||
      !this.touchStart ||
      this.pages === 0 ||
      !this.ownsInputTarget(event.target) ||
      this.isNativeInteraction(event.target)
    ) {
      return
    }

    const deltaY = this.touchStart.y - event.touches[0].clientY
    const deltaX = this.touchStart.x - event.touches[0].clientX
    if (
      deltaY === 0 ||
      Math.abs(deltaX) > Math.abs(deltaY) ||
      this.canScrollWithin(event.target, deltaY)
    ) {
      return
    }

    if (this.scrollLocker !== null || !this.state.scrollAgain) {
      event.preventDefault()
      return
    }

    const nextPage = this.getActivePageIndex() + (deltaY > 0 ? 1 : -1)
    if (nextPage < 0 || nextPage >= this.pages) return

    if (Math.abs(deltaY) < 10 || this.touchHandled) {
      event.preventDefault()
      return
    }

    if (this.requestPageChange(nextPage, 'touch')) {
      this.touchHandled = true
      event.preventDefault()
    }
  }

  private handleTouchEnd = (): void => {
    this.touchStart = null
    this.touchHandled = false
  }

  private handleKeyDown = (
    event: React.KeyboardEvent<HTMLDivElement>
  ): void => {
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

    const nextPage = this.getActivePageIndex() + direction
    if (nextPage < 0 || nextPage >= this.pages) return

    if (this.scrollLocker !== null || !this.state.scrollAgain) {
      event.preventDefault()
      return
    }

    if (this.requestPageChange(nextPage, 'keyboard')) {
      event.preventDefault()
    }
  }

  private handleScroll = (): void => {
    if (this.scrollAnimationFrame !== null) return

    const currentHash = window.location.hash
    if (currentHash !== this.lastObservedHash) {
      this.lastObservedHash = currentHash
      const hashPageIndex = this.getPageIndexFromHash()
      if (
        hashPageIndex !== null &&
        hashPageIndex !== this.getActivePageIndex()
      ) {
        this.navigateToLocationHash()
        return
      }
    }

    if (this.resizeScrollTop !== null) {
      if (window.scrollY === this.resizeScrollTop) return
      this.resizeScrollTop = null
    }

    const { scrollPos, scrollAgain } = this.state
    const pageIndex = this.getActivePageIndex()
    if (
      this.props.keyboardNavigation ||
      this.props.automaticScrolling === false ||
      this.state.normalFlow
    ) {
      if (this.pages === 0) return
      const currentPos = document.body.getBoundingClientRect().top
      let nextPage: number
      if (this.state.normalFlow) {
        let lowerBound = 0
        let upperBound = this.pages
        while (lowerBound < upperBound) {
          const middle = Math.floor((lowerBound + upperBound) / 2)
          if (this.pageTop(middle) <= window.scrollY) {
            lowerBound = middle + 1
          } else {
            upperBound = middle
          }
        }
        nextPage = Math.max(0, lowerBound - 1)
      } else {
        let lowerBound = 0
        let upperBound = this.pages - 1
        while (lowerBound < upperBound) {
          const middle = Math.floor((lowerBound + upperBound) / 2)
          if (this.pageTop(middle) < window.scrollY) {
            lowerBound = middle + 1
          } else {
            upperBound = middle
          }
        }
        nextPage = lowerBound
        if (
          lowerBound > 0 &&
          Math.abs(window.scrollY - this.pageTop(lowerBound - 1)) <
            Math.abs(window.scrollY - this.pageTop(lowerBound))
        ) {
          nextPage = lowerBound - 1
        }
      }
      if (nextPage !== pageIndex) {
        this.requestPageChange(nextPage, 'scroll', false)
      }
      if (currentPos !== scrollPos) {
        this.setState({ scrollPos: currentPos })
      }
      return
    }

    if (scrollAgain) {
      const currentPos = document.body.getBoundingClientRect().top
      if (currentPos > scrollPos) {
        if (pageIndex > 0) {
          this.requestPageChange(pageIndex - 1, 'scroll')
        }
      } else if (currentPos < scrollPos && pageIndex < this.pages - 1) {
        this.requestPageChange(pageIndex + 1, 'scroll')
      }
    } else {
      this.scrollWindowTo(this.pageTop(pageIndex))
    }
  }

  private handleResize = (): void => {
    const normalFlow = this.shouldUseNormalFlow()
    if (normalFlow !== this.state.normalFlow) {
      this.setNormalFlow(normalFlow)
      return
    }

    const height = this.measurePageHeight()
    const previousHeight = this.pageHeight
    this.pageHeight = height
    if (
      !this.props.realignOnResize ||
      this.state.normalFlow ||
      height <= 0 ||
      height === previousHeight ||
      this.pages === 0
    ) {
      return
    }

    this.cancelScrollAnimation()
    window.scrollTo({
      left: 0,
      top: this.pageTop(this.getActivePageIndex()),
      behavior: 'instant'
    })
    this.resizeScrollTop = window.scrollY
    this.setState({ scrollPos: document.body.getBoundingClientRect().top })
  }

  private shouldUseNormalFlow = (): boolean => {
    if (this.props.responsiveMode === 'flow') return true
    if (this.props.responsiveMode !== 'breakpoint') return false
    return window.innerWidth <= (this.props.responsiveBreakpoint ?? 768)
  }

  private setNormalFlow = (
    normalFlow: boolean,
    onSettled?: () => void
  ): void => {
    const pageIndex = Math.min(
      this.getActivePageIndex(),
      Math.max(0, this.pages - 1)
    )
    if (this.scrollLocker !== null) {
      clearTimeout(this.scrollLocker)
      this.scrollLocker = null
    }
    this.touchStart = null
    this.touchHandled = false

    const stateUpdate = { normalFlow, scrollAgain: true }
    const onLayoutSettled = (): void => {
      this.pageHeight = this.measurePageHeight()
      if (this.pages === 0) {
        onSettled?.()
        return
      }
      const top = this.pageTop(pageIndex)
      this.cancelScrollAnimation()
      window.scrollTo({ left: 0, top, behavior: 'instant' })
      this.resizeScrollTop = window.scrollY
      this.setState(
        {
          scrollPos: document.body.getBoundingClientRect().top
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

  private cancelScrollAnimation = (): void => {
    if (this.scrollAnimationFrame !== null) {
      window.cancelAnimationFrame(this.scrollAnimationFrame)
      this.scrollAnimationFrame = null
    }
  }

  private scrollWindowTo = (top: number): void => {
    this.cancelScrollAnimation()
    const prefersReducedMotion =
      this.props.respectReducedMotion &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = this.props.scrollDuration

    if (duration !== undefined && duration > 0 && !prefersReducedMotion) {
      const start = window.scrollY
      if (start === top) return
      const startTime = window.performance.now()
      const animate = (time: number): void => {
        const progress = Math.min((time - startTime) / duration, 1)
        window.scrollTo({
          left: 0,
          top: start + (top - start) * progress * (2 - progress),
          behavior: 'instant'
        })
        if (progress < 1) {
          this.scrollAnimationFrame = window.requestAnimationFrame(animate)
        } else {
          this.scrollAnimationFrame = null
          this.resizeScrollTop = window.scrollY
          this.setState({
            scrollPos: document.body.getBoundingClientRect().top
          })
        }
      }
      this.scrollAnimationFrame = window.requestAnimationFrame(animate)
    } else if (prefersReducedMotion || duration === 0) {
      window.scrollTo({ left: 0, top, behavior: 'instant' })
    } else {
      window.scrollTo(0, top)
    }
  }

  private pageTop = (pageIndex: number): number => {
    const scroller = this.scrollerRef.current
    if (!scroller) throw new Error('Cannot locate the page scroller')
    const page = scroller.children.item(pageIndex)
    if (!page) throw new Error(`Cannot locate page at index ${pageIndex}`)
    const pageRect = page.getBoundingClientRect()
    if (pageRect.height > 0) return pageRect.top + window.scrollY
    return (
      scroller.getBoundingClientRect().top +
      window.scrollY +
      this.measurePageHeight() * pageIndex
    )
  }

  private measurePageHeight = (): number => {
    const firstPage = this.scrollerRef.current?.children.item(0)
    return firstPage?.getBoundingClientRect().height || window.innerHeight
  }

  private commitPageChange = (
    event: PageChangeEvent,
    align = true,
    notifyIndexChange = this.props.pageIndex === undefined
  ): void => {
    if (event.previousIndex === event.nextIndex) return

    if (align) {
      this.scrollWindowTo(this.pageTop(event.nextIndex))
      if (this.scrollLocker !== null) clearTimeout(this.scrollLocker)
      this.scrollLocker = setTimeout(() => {
        this.setState({ scrollAgain: true })
        this.scrollLocker = null
      }, this.props.scrollLockDuration ?? 1000)
    }

    const stateUpdate = {
      scrollPos: document.body.getBoundingClientRect().top,
      scrollAgain: align ? false : this.state.scrollAgain
    }
    const callbacks = (): void => {
      this.syncPageToHash(event)
      if (notifyIndexChange) {
        this.props.onPageIndexChange?.(event.nextIndex, event)
      }
      this.props.onAfterPageChange?.(event)
    }

    if (this.props.pageIndex === undefined) {
      this.setState({ ...stateUpdate, pageIndex: event.nextIndex }, callbacks)
    } else {
      this.setState(stateUpdate, callbacks)
    }
  }

  private syncPageToHash = (event: PageChangeEvent): void => {
    if (event.trigger !== 'history') {
      this.lastLocationPageChange = null
    }
    if (!this.props.syncHash || event.trigger === 'history') return
    const sectionId = this.props.sectionIds?.[event.nextIndex]
    if (sectionId === undefined) return

    const hash = `#${encodeURIComponent(sectionId)}`
    if (window.location.hash !== hash) {
      window.history.pushState(window.history.state, '', hash)
    }
    this.lastObservedHash = window.location.hash
  }

  private requestPageChange = (
    pageIndex: number,
    trigger: PageChangeTrigger,
    align = true
  ): boolean => {
    if (
      !Number.isInteger(pageIndex) ||
      pageIndex < 0 ||
      pageIndex >= this.pages ||
      pageIndex === this.getActivePageIndex() ||
      this.notifyingParent
    ) {
      return false
    }

    const event: PageChangeEvent = {
      previousIndex: this.getActivePageIndex(),
      nextIndex: pageIndex,
      trigger
    }
    if (this.props.onBeforePageChange?.(event) === false) return false

    if (this.props.pageIndex !== undefined) {
      this.pendingControlledChange = { event, align }
      // Keep the latest request for a delayed commit, even if the parent
      // ignores an earlier request without rendering again.
      this.notifyingParent = true
      try {
        this.props.onPageIndexChange?.(pageIndex, event)
      } finally {
        this.notifyingParent = false
      }
      return true
    }

    this.commitPageChange(event, align)
    return true
  }

  public goToPage = (index: number): boolean =>
    this.requestPageChange(index, 'imperative')

  private navigateToPage = (index: number): boolean => {
    if (
      Number.isInteger(index) &&
      index >= 0 &&
      index < this.pages &&
      index === this.getActivePageIndex()
    ) {
      this.scrollWindowTo(this.pageTop(index))
      return true
    }

    return this.requestPageChange(index, 'navigation')
  }

  private renderChildren = (): React.ReactNode[] => {
    const childElements: React.ReactNode[] = []
    const navButtons: NonNullable<PageNavProps['navButtons']> = []
    let pageIndicator: React.ReactElement<PageIndicatorProps> | undefined
    let pageNav: React.ReactElement<PageNavProps> | undefined
    let pageCount = 0

    getValidChildren(this.props.children).forEach((child) => {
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

        pageCount++
        childElements.push(
          React.cloneElement(page, { normalFlow: this.state.normalFlow })
        )
      } else if (child.type === PageIndicator) {
        pageIndicator = child as React.ReactElement<PageIndicatorProps>
      } else if (child.type === PageNav) {
        pageNav = child as React.ReactElement<PageNavProps>
      }
    })

    this.pages = pageCount

    if (pageIndicator) {
      childElements.push(
        React.cloneElement(pageIndicator, {
          pageCount: this.pages,
          activePage: this.getActivePageIndex(),
          goToPage: this.navigateToPage
        })
      )
    }

    if (pageNav) {
      childElements.push(
        React.cloneElement(pageNav, {
          goToPage: this.navigateToPage,
          navButtons,
          activePage: this.getActivePageIndex()
        })
      )
    }

    return childElements
  }

  render(): React.ReactElement {
    const {
      scrollLockDuration,
      scrollDuration,
      automaticScrolling,
      responsiveMode,
      responsiveBreakpoint,
      pageIndex,
      initialPageIndex,
      sectionIds,
      syncHash,
      onPageIndexChange,
      onBeforePageChange,
      onAfterPageChange,
      preserveActivePage,
      keyboardNavigation,
      respectReducedMotion,
      realignOnResize,
      onKeyDown,
      ...divProps
    } = this.props
    if (
      scrollLockDuration !== undefined &&
      (!Number.isFinite(scrollLockDuration) ||
        scrollLockDuration < 0 ||
        scrollLockDuration > 2147483647)
    ) {
      throw new RangeError(
        'scrollLockDuration must be a finite number between 0 and 2147483647 milliseconds'
      )
    }
    if (
      scrollDuration !== undefined &&
      (!Number.isFinite(scrollDuration) ||
        scrollDuration < 0 ||
        scrollDuration > 2147483647)
    ) {
      throw new RangeError(
        'scrollDuration must be finite and in the range 0 to 2147483647 milliseconds'
      )
    }
    if (
      responsiveMode !== undefined &&
      responsiveMode !== 'fullpage' &&
      responsiveMode !== 'flow' &&
      responsiveMode !== 'breakpoint'
    ) {
      throw new TypeError(
        'responsiveMode must be "fullpage", "flow", or "breakpoint"'
      )
    }
    if (
      responsiveBreakpoint !== undefined &&
      (!Number.isFinite(responsiveBreakpoint) || responsiveBreakpoint < 0)
    ) {
      throw new RangeError(
        'responsiveBreakpoint must be a finite non-negative number'
      )
    }

    if (pageIndex !== undefined && initialPageIndex !== undefined) {
      throw new TypeError('Use either pageIndex or initialPageIndex, not both')
    }

    const children = this.renderChildren()
    const initialIndex = pageIndex ?? initialPageIndex ?? 0
    if (
      !Number.isInteger(initialIndex) ||
      initialIndex < 0 ||
      (this.pages === 0 ? initialIndex !== 0 : initialIndex >= this.pages)
    ) {
      throw new RangeError(
        `page index must be an integer between 0 and ${Math.max(0, this.pages - 1)}`
      )
    }
    if (syncHash && sectionIds === undefined) {
      throw new TypeError('syncHash requires sectionIds')
    }
    if (sectionIds !== undefined) {
      if (!Array.isArray(sectionIds)) {
        throw new TypeError('sectionIds must be an array')
      }
      if (sectionIds.length !== this.pages) {
        throw new RangeError(
          `sectionIds must contain one identifier for each of the ${this.pages} pages`
        )
      }
      const uniqueIds = new Set<string>()
      for (const sectionId of sectionIds) {
        if (
          typeof sectionId !== 'string' ||
          sectionId.length === 0 ||
          /\s/.test(sectionId)
        ) {
          throw new TypeError(
            'sectionIds must contain non-empty identifiers without whitespace'
          )
        }
        if (uniqueIds.has(sectionId)) {
          throw new TypeError('sectionIds must contain unique identifiers')
        }
        uniqueIds.add(sectionId)
      }
    }

    return (
      <div
        {...divProps}
        ref={this.scrollerRef}
        onKeyDown={keyboardNavigation ? this.handleKeyDown : onKeyDown}
      >
        {children}
      </div>
    )
  }
}
