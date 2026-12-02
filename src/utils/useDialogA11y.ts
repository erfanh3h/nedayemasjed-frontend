import { nextTick, onBeforeUnmount, watch, type Ref } from 'vue'

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function useDialogA11y(
  isOpen: Ref<boolean>,
  containerRef: Ref<HTMLElement | null>,
  onClose: () => void,
) {
  let previousActive: HTMLElement | null = null
  let listening = false

  function getFocusable(): HTMLElement[] {
    if (!containerRef.value) return []
    return Array.from(containerRef.value.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
      (el) => el.offsetParent !== null || el === document.activeElement,
    )
  }

  function handleKeydown(e: KeyboardEvent) {
    if (!isOpen.value) return
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
      return
    }
    if (e.key === 'Tab' && containerRef.value) {
      const focusables = getFocusable()
      if (focusables.length === 0) {
        e.preventDefault()
        containerRef.value.focus()
        return
      }
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (e.shiftKey) {
        if (document.activeElement === first || !containerRef.value.contains(document.activeElement)) {
          e.preventDefault()
          last.focus()
        }
      } else if (document.activeElement === last || !containerRef.value.contains(document.activeElement)) {
        e.preventDefault()
        first.focus()
      }
    }
  }

  function attach() {
    if (listening) return
    window.addEventListener('keydown', handleKeydown)
    listening = true
  }

  function detach() {
    if (!listening) return
    window.removeEventListener('keydown', handleKeydown)
    listening = false
  }

  watch(
    isOpen,
    async (open) => {
      if (open) {
        previousActive = document.activeElement instanceof HTMLElement ? document.activeElement : null
        attach()
        await nextTick()
        const focusables = getFocusable()
        if (focusables.length > 0) {
          focusables[0].focus()
        } else {
          containerRef.value?.focus()
        }
      } else {
        detach()
        if (previousActive && document.contains(previousActive)) {
          previousActive.focus()
        }
        previousActive = null
      }
    },
    { immediate: true },
  )

  onBeforeUnmount(() => {
    detach()
    if (previousActive && document.contains(previousActive)) {
      previousActive.focus()
    }
    previousActive = null
  })
}
