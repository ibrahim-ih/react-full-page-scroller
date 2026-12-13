import React from 'react'
import Page from './Page'
import PageIndicator, { PageIndicatorProps } from './PageIndicator'
import PageNav, { PageNavProps } from './PageNav'
import { getValidChildren } from './helper'
import type { PageProps } from './Page'

type PageScrollerProps = React.HTMLAttributes<HTMLDivElement> & {
  scrollLockDuration?: number
}

interface PageScrollerState {
  scrollPos: number
  pageIndex: number
  scrollAgain: boolean
}

export default class PageScroller extends React.Component<
  PageScrollerProps,
  PageScrollerState
> {
  private pages = 0
  private scrollLocker: ReturnType<typeof setTimeout> | null = null
  private touchStart: { x: number; y: number } | null = null
  private touchHandled = false

  state: PageScrollerState = {
    scrollPos: 0,
    pageIndex: 0,
    scrollAgain: true
  }

  componentDidMount(): void {
    window.addEventListener('scroll', this.handleScroll)
    window.addEventListener('wheel', this.handleWheel, { passive: false })
    window.addEventListener('touchstart', this.handleTouchStart, {
      passive: true
    })
    window.addEventListener('touchmove', this.handleTouchMove, {
      passive: false
    })
    window.addEventListener('touchend', this.handleTouchEnd)
    window.addEventListener('touchcancel', this.handleTouchEnd)
  }

  componentDidUpdate(): void {
    const lastPageIndex = Math.max(0, this.pages - 1)
    if (this.state.pageIndex > lastPageIndex) {
      // The guard prevents an update loop when pages are removed.
      // eslint-disable-next-line @eslint-react/no-set-state-in-component-did-update
      this.setState({ pageIndex: lastPageIndex })
    }
  }

  componentWillUnmount(): void {
    window.removeEventListener('scroll', this.handleScroll)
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

  private handleWheel = (event: WheelEvent): void => {
    if (
      event.defaultPrevented ||
      !event.cancelable ||
      event.ctrlKey ||
      event.shiftKey ||
      event.deltaY === 0 ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
      this.pages === 0 ||
      this.canScrollWithin(event.target, event.deltaY)
    ) {
      return
    }

    event.preventDefault()
    if (this.scrollLocker !== null || !this.state.scrollAgain) return

    const nextPage = this.state.pageIndex + (event.deltaY > 0 ? 1 : -1)
    if (nextPage >= 0 && nextPage < this.pages) {
      this.scroll(window.innerHeight, nextPage)
    }
  }

  private handleTouchStart = (event: TouchEvent): void => {
    if (event.touches.length !== 1) {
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
      event.defaultPrevented ||
      !event.cancelable ||
      event.touches.length !== 1 ||
      !this.touchStart ||
      this.pages === 0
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

    event.preventDefault()
    if (
      Math.abs(deltaY) < 10 ||
      this.touchHandled ||
      this.scrollLocker !== null ||
      !this.state.scrollAgain
    ) {
      return
    }

    this.touchHandled = true
    const nextPage = this.state.pageIndex + (deltaY > 0 ? 1 : -1)
    if (nextPage >= 0 && nextPage < this.pages) {
      this.scroll(window.innerHeight, nextPage)
    }
  }

  private handleTouchEnd = (): void => {
    this.touchStart = null
    this.touchHandled = false
  }

  private handleScroll = (): void => {
    const { scrollPos, pageIndex, scrollAgain } = this.state
    const winHeight = window.innerHeight

    if (scrollAgain) {
      const currentPos = document.body.getBoundingClientRect().top
      if (currentPos > scrollPos) {
        if (pageIndex > 0) {
          this.scroll(winHeight, pageIndex - 1)
        }
      } else if (currentPos < scrollPos && pageIndex < this.pages - 1) {
        this.scroll(winHeight, pageIndex + 1)
      }
    } else {
      window.scrollTo(0, pageIndex * winHeight)
    }
  }

  private scroll = (winHeight: number, pageIndex: number): void => {
    window.scrollTo(0, winHeight * pageIndex)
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
    this.scroll(window.innerHeight, index)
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
        childElements.push(child)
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
          navButtons
        })
      )
    }

    return childElements
  }

  render(): React.ReactElement {
    const { scrollLockDuration, ...divProps } = this.props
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

    return <div {...divProps}>{this.renderChildren()}</div>
  }
}
