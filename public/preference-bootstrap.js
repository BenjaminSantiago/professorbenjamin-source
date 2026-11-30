try {
  const storedTheme = localStorage.getItem('theme')
  const storedFont = localStorage.getItem('font')
  const theme = ['dark', 'light', 'gray'].includes(storedTheme) ? storedTheme : 'dark'
  const font = ['terminal', 'iosevka', 'garamond', 'sans'].includes(storedFont) ? storedFont : 'terminal'
  document.documentElement.className = `theme-${theme} font-${font}`
} catch {}
