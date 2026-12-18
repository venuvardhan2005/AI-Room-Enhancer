module.exports = {
  content: [
    '../templates/**/*.html',
    '../**/templates/**/*.html',
    '../static/js/**/*.js',
  ],
  theme: {
    fontFamily: {
      sans: ['Inter', 'system-ui', 'sans-serif'],
    },
    extend: {
      colors: {
        primary: '#2563EB', // Blue 600 - sleek accent
        'primary-light': '#60A5FA', // Blue 400
        accent: '#18181B', // Zinc 900 - dark secondary actions/text
        'accent-light': '#3F3F46', // Zinc 700
        'background-main': '#FAFAFA', // Zinc 50 - 60%
        'background-secondary': '#E4E4E7', // Zinc 200 - 30% background/borders
        'card-background': '#FFFFFF', // White cards
        'text-dark': '#09090B', // Zinc 950 - Headings (30%)
        'text-light': '#71717A', // Zinc 500 - Body (30%)
        muted: '#A1A1AA', // Zinc 400
        success: '#10B981', // Emerald 500
        warning: '#F59E0B', // Amber 500
        danger: '#EF4444', // Red 500
      },
      animation: {
        'fade-in': 'fade-in 0.5s ease-out forwards',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: 0 },
          '100%': { opacity: 1 },
        },
      },
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
    require('@tailwindcss/typography'),
  ],
};
