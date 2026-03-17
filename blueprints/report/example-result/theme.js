// Report Dashboard - Shared Theme Management
// Handles theme switching and persistence across all visualization pages

(function() {
    'use strict';

    const THEME_STORAGE_KEY = 'report-viz-theme';

    /**
     * Get the user's preferred theme
     * Checks localStorage first, then falls back to system preference
     */
    function getPreferredTheme() {
        const stored = localStorage.getItem(THEME_STORAGE_KEY);
        if (stored && (stored === 'light' || stored === 'dark')) {
            return stored;
        }
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }

    /**
     * Apply and persist the theme
     */
    function setTheme(theme) {
        if (theme !== 'light' && theme !== 'dark') {
            console.warn('Invalid theme:', theme);
            return;
        }
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem(THEME_STORAGE_KEY, theme);
    }

    /**
     * Toggle between light and dark themes
     */
    function toggleTheme() {
        const current = document.documentElement.getAttribute('data-theme') || 'light';
        const newTheme = current === 'dark' ? 'light' : 'dark';
        setTheme(newTheme);
    }

    /**
     * Initialize theme on page load
     */
    function initTheme() {
        setTheme(getPreferredTheme());
    }

    // Make functions globally available
    window.reportTheme = {
        get: getPreferredTheme,
        set: setTheme,
        toggle: toggleTheme,
        init: initTheme
    };

    // Initialize theme immediately
    initTheme();

    // Also expose individual functions for backwards compatibility
    window.getPreferredTheme = getPreferredTheme;
    window.setTheme = setTheme;
    window.toggleTheme = toggleTheme;
})();
