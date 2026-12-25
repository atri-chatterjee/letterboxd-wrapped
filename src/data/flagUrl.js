/** Where a country's flag is, among the project's own files (public/flags). */
export const flagUrl = (code) => `${import.meta.env.BASE_URL}flags/${code.toLowerCase()}.webp`
