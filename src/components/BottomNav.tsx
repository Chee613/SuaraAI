/**
 * Bottom tab bar — ports the NavigationBar in MainActivity.kt.
 *
 * Two destinations, same labels and icons as the app: "Sign → Voice" on a
 * Videocam icon, "Text → Sign" on AccessibilityNew. The selected pill uses
 * Material 3's indicator, which is why the active item has a filled capsule
 * behind the icon rather than just a colour change.
 */

export type Tab = 'camera' | 'avatar'

interface Props {
  tab: Tab
  onChange: (tab: Tab) => void
}

export function BottomNav({ tab, onChange }: Props) {
  return (
    <nav className="nav" role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={tab === 'camera'}
        className={`nav__item${tab === 'camera' ? ' nav__item--active' : ''}`}
        onClick={() => onChange('camera')}
      >
        <span className="nav__indicator">
          {/* Icons.Filled.Videocam */}
          <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
            <path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z" />
          </svg>
        </span>
        <span className="nav__label">Sign → Voice</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={tab === 'avatar'}
        className={`nav__item${tab === 'avatar' ? ' nav__item--active' : ''}`}
        onClick={() => onChange('avatar')}
      >
        <span className="nav__indicator">
          {/* SuaraAI logo mark */}
          <img
            className="nav__logo"
            src={`${import.meta.env.BASE_URL}logo-mark.png`}
            width="26"
            height="26"
            alt=""
          />
        </span>
        <span className="nav__label">Text → Sign</span>
      </button>
    </nav>
  )
}
