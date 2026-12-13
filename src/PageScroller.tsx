import React from 'react'
import Page from './Page'
import PageIndicator, { PageIndicatorProps } from './PageIndicator'
import PageNav, { PageNavProps } from './PageNav'
import { getValidChildren } from './helper'
import type { PageProps } from './Page'
import type { ResponsiveMode } from './types'

type PageScrollerProps = React.HTMLAttributes<HTMLDivElement> & {
  scrollLockDuration?: number
  automaticScrolling?: boolean
  responsiveMode?: ResponsiveMode
  responsiveBreakpoint?: number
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

export default class PageScroller extends React.Component<
  PageScrollerProps,
  PageScrollerState
> {
  private pages = 0
  private scrollLocker: ReturnType<typeof setTimeout> | null = null
  private touchStart: { x: number; y: number } | null = null
  private touchHandled = false
  private scrollerRef = React.createRef<HTMLDivElement>()
  private pageHeight = 0
  private resizeScrollTop: number | null = null

  state: PageScrollerState = {
    scrollPos: 0,
    pageIndex: 0,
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
    const normalFlow = this.shouldUseNormalFlow()
    if (normalFlow !== this.state.normalFlow) {
      this.setNormalFlow(normalFlow)
    }
    if (
      this.props.keyboardNavigation ||
      this.props.automaticScrolling === false ||
      this.state.normalFlow
    ) {
      this.handleScroll()
    }
  }

  componentDidUpdate(previousProps: PageScrollerProps): void {
    if (
      previousProps.responsiveMode !== this.props.responsiveMode ||
      previousProps.responsiveBreakpoint !== this.props.responsiveBreakpoint
    ) {
      this.handleResize()
      if (this.state.normalFlow !== this.shouldUseNormalFlow()) return
    }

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

    if (
      this.props.preserveActivePage &&
      this.pages > 0 &&
      previousProps.children !== this.props.children
    ) {
      const previousPages = getValidChildren(previousProps.children).filter(
        (child) => child.type === Page
      )
      const currentPages = getValidChildren(this.props.children).filter(
        (child) => child.type === Page
      )
      const activeKey = previousPages[this.state.pageIndex]?.key
      const matchingIndex =
        activeKey == null
          ? -1
          : currentPages.findIndex((page) => page.key === activeKey)
      const nextIndex =
        matchingIndex < 0
          ? Math.min(this.state.pageIndex, this.pages - 1)
          : matchingIndex

      if (nextIndex !== this.state.pageIndex) {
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
    if (this.state.pageIndex > lastPageIndex) {
      // The guard prevents an update loop when pages are removed.
      // eslint-disable-next-line @eslint-react/no-set-state-in-component-did-update
      this.setState({ pageIndex: lastPageIndex })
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
    if (this.scrollLocker !== null) {
      clearTimeout(this.scrollLocker)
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

    const nextPage = this.state.pageIndex + (event.deltaY > 0 ? 1 : -1)
    if (nextPage < 0 || nextPage >= this.pages) return

    event.preventDefault()
    this.scroll(nextPage)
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

    const nextPage = this.state.pageIndex + (deltaY > 0 ? 1 : -1)
    if (nextPage < 0 || nextPage >= this.pages) return

    event.preventDefault()
    if (Math.abs(deltaY) < 10 || this.touchHandled) return

    this.touchHandled = true
    this.scroll(nextPage)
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

    const nextPage = this.state.pageIndex + direction
    if (nextPage < 0 || nextPage >= this.pages) return

    event.preventDefault()
    if (this.scrollLocker !== null || !this.state.scrollAgain) return
    this.scroll(nextPage)
  }

  private handleScroll = (): void => {
    if (this.resizeScrollTop !== null) {
      if (window.scrollY === this.resizeScrollTop) return
      this.resizeScrollTop = null
    }

    const { scrollPos, pageIndex, scrollAgain } = this.state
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
      if (nextPage !== pageIndex || currentPos !== scrollPos) {
        this.setState({ pageIndex: nextPage, scrollPos: currentPos })
      }
      return
    }

    if (scrollAgain) {
      const currentPos = document.body.getBoundingClientRect().top
      if (currentPos > scrollPos) {
        if (pageIndex > 0) {
          this.scroll(pageIndex - 1)
        }
      } else if (currentPos < scrollPos && pageIndex < this.pages - 1) {
        this.scroll(pageIndex + 1)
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

    window.scrollTo({
      left: 0,
      top: this.pageTop(this.state.pageIndex),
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

  private setNormalFlow = (normalFlow: boolean): void => {
    const pageIndex = Math.min(
      this.state.pageIndex,
      Math.max(0, this.pages - 1)
    )
    if (this.scrollLocker !== null) {
      clearTimeout(this.scrollLocker)
      this.scrollLocker = null
    }
    this.touchStart = null
    this.touchHandled = false

    this.setState({ normalFlow, pageIndex, scrollAgain: true }, () => {
      this.pageHeight = this.measurePageHeight()
      if (this.pages === 0) return
      const top = this.pageTop(pageIndex)
      window.scrollTo({ left: 0, top, behavior: 'instant' })
      this.resizeScrollTop = window.scrollY
      this.setState({
        scrollPos: document.body.getBoundingClientRect().top
      })
    })
  }

  private scrollWindowTo = (top: number): void => {
    if (
      this.props.respectReducedMotion &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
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

  private scroll = (pageIndex: number): void => {
    this.scrollWindowTo(this.pageTop(pageIndex))
    if (this.scrollLocker !== null) {
      clearTimeout(this.scrollLocker)
    }

    this.scrollLocker = setTimeout(() => {
      this.setState({ scrollAgain: true })
      this.scrollLocker = null
    }, this.props.scrollLockDuration ?? 1000)

    this.setState({
      scrollPos: document.body.getBoundingClientRect().top,
      pageIndex,
      scrollAgain: false
    })
  }

  private goToPage = (index: number): void => {
    this.scroll(index)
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
          activePage: this.state.pageIndex,
          goToPage: this.goToPage
        })
      )
    }

    if (pageNav) {
      childElements.push(
        React.cloneElement(pageNav, {
          goToPage: this.goToPage,
          navButtons,
          activePage: this.state.pageIndex
        })
      )
    }

    return childElements
  }

  render(): React.ReactElement {
    const {
      scrollLockDuration,
      automaticScrolling,
      responsiveMode,
      responsiveBreakpoint,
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

    return (
      <div
        {...divProps}
        ref={this.scrollerRef}
        onKeyDown={keyboardNavigation ? this.handleKeyDown : onKeyDown}
      >
        {this.renderChildren()}
      </div>
    )
  }
}
