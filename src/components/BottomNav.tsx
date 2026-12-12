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
          {/* Google Meet glyph (Simple Icons, CC0) in its brand colour */}
          <svg className="nav__meet" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path
              fill="#00897B"
              d="M5.53 2.13 0 7.75h5.53zm.398 0v5.62h7.608v3.65l5.47-4.45c-.014-1.22.031-2.25-.025-3.46-.148-1.09-1.287-1.47-2.236-1.360zM23.1 4.32c-.802.295-1.358.995-2.047 1.49-2.506 2.05-4.982 4.12-7.468 6.19 3.025 2.590 6.04 5.18 9.065 7.76 1.218.671 1.428-.814 1.328-1.64v-13a.828.828 0 0 0-.877-.825zM.038 8.15v7.7h5.53v-7.7zm13.577 8.1H6.008v5.62c3.864-.006 7.737.011 11.580-.009 1.02-.07 1.618-1.12 1.468-2.07v-2.51l-5.47-4.68v3.650zm-13.577 0c.02 1.44-.041 2.88.033 4.31.162.948 1.158 1.43 2.047 1.31h3.464v-5.62z"
            />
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
