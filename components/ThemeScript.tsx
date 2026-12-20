/**
 * Runs synchronously before paint to set the theme class on <html>, so there's
 * no flash of the wrong theme. Dark is the default (matches :root tokens), so
 * dark visitors never flash; light is applied from storage or system pref.
 */
export default function ThemeScript() {
  const code = `(function(){try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';}document.documentElement.classList.add(t);}catch(e){document.documentElement.classList.add('dark');}})();`;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
