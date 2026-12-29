const config = {
	darkMode: 'class',
	content: ['./src/**/*.{html,js,svelte,ts}'],

	theme: {
		extend: {
			colors: {
				// page background: a pale green that the white cards sit on
				canvas: { DEFAULT: '#e2f4e9', dark: '#14182f' },
				// the Orbbits kit: navy ink, blue-grey lines
				slate: {
					50: '#f3f7fa',
					100: '#e6eef4',
					200: '#c9d9e3',
					300: '#a9b8c6',
					400: '#626a88',
					500: '#565c79',
					600: '#4b506b',
					700: '#333b63',
					800: '#262c4f',
					900: '#1b2145'
				},
				"dark-tokyo-purple-01": "#7B25F2",
				"dark-tokyo-purple-02": "#B217E8",
				"dark-tokyo-purple-03": "#660FAC",
				"dark-tokyo-purple-04": "#542CB3",
				"dark-tokyo-purple-05": "#502B92",
				"dark-tokyo-purple-06": "#6A428B",
				"dark-tokyo-purple-07": "#BA3884",
				"dark-tokyo-purple-08": "#6E506F",
				"dark-tokyo-blue-01": "#05BCE3",
				"light-tokyo-blue-02": "#BBF6FF",
				"dark-tokyo-blue-03": "#1596ED",
				"light-tokyo-blue-04": "#0CF3E3",
				"light-tokyo-blue-05": "#18CABE",
				"dark-tokyo-blue-06": "#6E70DF",
				"dark-tokyo-green-01": "#1A9E00",
				"light-tokyo-green-02": "#C3DDC6",
				"dark-tokyo-green-03": "#059689",
				"dark-tokyo-green-04": "#D70F72",
				"light-tokyo-orange-01": "#F6985A",
				"dark-tokyo-orange-02": "#F3A22D",
				"light-tokyo-orange-03": "#F2BB95",
				"dark-tokyo-pink-01": "#E7116F",
				"dark-tokyo-pink-02": "#FB068A",
				"dark-tokyo-pink-03": "#D70F72",
				"dark-tokyo-red-01": "#EE062F",
				"dark-tokyo-red-02": "#9B0040",
				"light-bedroom-gray": "#E5E5E5",
				"dark-bedroom-green": "#ABCAC5",
				"dark-bedroom-brown": "#B0A494",
				"light-beach-green": "#AEC1B3",
				"dark-beach-black": "#1b2145",
				"light-sand-green": "#e6eef4",
				"send-green": "#48bb78",
				// the current section's colour, set by the layout as --accent-rgb ("72 187 120")
				accent: ({ opacityValue }) =>
					opacityValue === undefined
						? 'rgb(var(--accent-rgb, 72 187 120))'
						: `rgb(var(--accent-rgb, 72 187 120) / ${opacityValue})`,
				// insight tokens, used by the salary charts
				ph: {
					blue: '#3a5fc4',
					'blue-dark': '#7f9cf0',
					border: '#a9b8c6',
					'border-dark': '#4d5680',
					surface: '#FFFFFF',
					'surface-dark': '#1b2145',
					secondary: '#f3f7fa',
					'secondary-dark': '#262c4f',
					text: '#1b2145',
					'text-dark': '#f1f3fa',
					muted: '#4b506b',
					'muted-dark': '#b6bdd6'
				}
			},
			// large corners on boxes, smaller on buttons and fields, smallest on chips and tags
			borderRadius: {
				DEFAULT: '6px',
				sm: '4px',
				md: '10px',
				lg: '10px',
				xl: '16px',
				'2xl': '16px',
				full: '8px'
			},
			fontSize: {
				"l": '1.0625rem'
			}
		}
	},

	plugins: [
		require('@tailwindcss/forms'),
	]
	
};

module.exports = config;
