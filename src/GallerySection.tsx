import { useEffect, useId, useRef, useState } from 'react'
import { galleryScenes, type SceneGalleryItem } from './data'

const sceneTimelineScope = ['--gallery-steps', ...galleryScenes.map((scene) => `--gallery-${scene.id}`)].join(', ')

function ScenePicture({
  scene,
  sizes,
  lazy,
  className,
}: {
  scene: SceneGalleryItem
  sizes: string
  lazy: boolean
  className?: string
}) {
  return (
    <picture className={className}>
      {scene.avifSrcSet && <source type="image/avif" srcSet={scene.avifSrcSet} sizes={sizes} />}
      <source type="image/webp" srcSet={scene.webpSrcSet} sizes={sizes} />
      <img
        src={scene.fallbackSrc}
        alt={scene.alt}
        width={scene.width}
        height={scene.height}
        loading={lazy ? 'lazy' : undefined}
        decoding="async"
      />
    </picture>
  )
}

export function GallerySection() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const railFillRef = useRef<HTMLSpanElement>(null)
  const stepsWrapRef = useRef<HTMLDivElement>(null)
  const dialogTitleId = useId()
  const activeScene = activeIndex !== null ? galleryScenes[activeIndex] : null

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (activeIndex !== null && !dialog.open) {
      dialog.showModal()
    } else if (activeIndex === null && dialog.open) {
      dialog.close()
    }
  }, [activeIndex])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const onClose = () => {
      setActiveIndex(null)
    }
    dialog.addEventListener('close', onClose)

    // Light-dismiss fallback for browsers without native <dialog closedby="any">
    let removeLightDismiss: (() => void) | undefined
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const onBackdropClick = (event: MouseEvent) => {
        if (event.target !== dialog) return
        const rect = dialog.getBoundingClientRect()
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width
        if (!inside) {
          dialog.close()
        }
      }
      dialog.addEventListener('click', onBackdropClick)
      removeLightDismiss = () => dialog.removeEventListener('click', onBackdropClick)
    }

    return () => {
      dialog.removeEventListener('close', onClose)
      removeLightDismiss?.()
    }
  }, [])

  // JS scroll fallback only when CSS scroll-driven animation timelines aren't supported
  useEffect(() => {
    const motionReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const supportsScrollDriven = CSS.supports(
      '(animation-timeline: scroll()) and (animation-range: 0% 100%) and (timeline-scope: --gallery-steps)',
    )
    if (motionReduced || supportsScrollDriven) return

    const stage = stageRef.current
    const railFill = railFillRef.current
    const stepsWrap = stepsWrapRef.current
    if (!stage || !railFill || !stepsWrap) return

    const layers = stage.querySelectorAll<HTMLDivElement>('.scene-story-layer + .scene-story-layer')
    const steps = stepsWrap.querySelectorAll<HTMLElement>('.scene-step + .scene-step')

    let rafId: number | null = null
    const updateFallback = () => {
      rafId = null
      const viewportHeight = document.documentElement.clientHeight
      steps.forEach((step, index) => {
        const rect = step.getBoundingClientRect()
        const enterProgress = (viewportHeight - rect.top) / Math.min(rect.height, viewportHeight)
        const opacity = Math.min(1, Math.max(0, (enterProgress - 0.28) / (0.58 - 0.28)))
        layers[index].style.opacity = String(opacity)
      })

      const wrapRect = stepsWrap.getBoundingClientRect()
      const totalTravel = Math.max(1, wrapRect.height - viewportHeight)
      const storyProgress = Math.min(1, Math.max(0, -wrapRect.top / totalTravel))
      railFill.style.transform = `scaleX(${storyProgress})`
    }

    const onScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(updateFallback)
      }
    }

    const observer = new IntersectionObserver(onScroll, {
      threshold: Array.from({ length: 21 }, (_, i) => i / 20),
    })
    steps.forEach((step) => observer.observe(step))
    observer.observe(stepsWrap)
    updateFallback()

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const stepScene = (delta: number) => {
    if (activeIndex === null) return
    setActiveIndex((activeIndex + delta + galleryScenes.length) % galleryScenes.length)
  }

  return (
    <section id="gallery" className="scene-story" aria-labelledby="gallery-title">
      <div className="scene-story-grid" style={{ timelineScope: sceneTimelineScope }}>
        <div className="scene-story-stage" ref={stageRef} aria-hidden="true">
          {galleryScenes.map((scene) => (
            <div
              key={scene.id}
              className="scene-story-layer"
              style={{ animationTimeline: `--gallery-${scene.id}` }}
            >
              <ScenePicture
                scene={scene}
                sizes="100vw"
                lazy
                className={`scene-story-pic scene-story-pic-${scene.id}`}
              />
            </div>
          ))}

          <div className="scene-story-hud">
            <div className="container scene-story-hud-inner">
              <div className="scene-story-rail">
                <span className="scene-story-rail-fill" ref={railFillRef} />
              </div>
            </div>
          </div>
        </div>

        <div className="scene-story-steps" ref={stepsWrapRef}>
          <header className="scene-story-intro">
            <div className="container">
              <div className="scene-intro-bar">
                <h2 id="gallery-title">实景运转风貌</h2>
                <p>Minecraft 实机光影下的街区道口、电气化明洞与干线机车运转实录</p>
              </div>
            </div>
          </header>

          {galleryScenes.map((scene, index) => (
            <article
              key={scene.id}
              className="scene-step"
              style={{ viewTimelineName: `--gallery-${scene.id}` }}
            >
              <div className="scene-step-reduced-media">
                <ScenePicture
                  scene={scene}
                  sizes="100vw"
                  lazy
                  className={`scene-story-pic scene-story-pic-${scene.id}`}
                />
              </div>
              <div className="container scene-step-container">
                <div className={`scene-note ${index % 2 === 0 ? 'scene-note-start' : 'scene-note-end'}`}>
                  <div className="scene-note-head">
                    <span className="card-index mono">{scene.tag}</span>
                    <button
                      type="button"
                      className="scene-expand-link"
                      aria-label={`查看 16:9 完整原图：${scene.title}`}
                      onClick={() => setActiveIndex(index)}
                    >
                      查看 16:9 原图
                    </button>
                  </div>
                  <h3>{scene.title}</h3>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      <dialog
        ref={dialogRef}
        className="gallery-dialog"
        aria-labelledby={dialogTitleId}
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        {activeScene && (
          <div className="gallery-dialog-surface">
            <div className="gallery-dialog-bar">
              <div className="gallery-dialog-title">
                <span className="card-index mono">{activeScene.tag}</span>
                <h2 id={dialogTitleId}>{activeScene.title}</h2>
              </div>
              <form method="dialog">
                <button type="submit" className="chip">
                  关闭
                </button>
              </form>
            </div>

            <div className="gallery-dialog-media">
              <ScenePicture scene={activeScene} sizes="min(92vw, 60rem)" lazy={false} />
            </div>

            <div className="gallery-dialog-footer">
              <div className="gallery-dialog-nav" role="group" aria-label="切换实景画面">
                <button type="button" className="chip" onClick={() => stepScene(-1)}>
                  上一张
                </button>
                <button type="button" className="chip" onClick={() => stepScene(1)}>
                  下一张
                </button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </section>
  )
}
