/** Fotos ilustrativas del Figma para programas que aún no tienen portada; se elige una fija por programa. */
const illustrative = ['/brand/programa-1.jpg', '/brand/programa-2.jpg', '/brand/programa-3.jpg', '/brand/hero-voluntariado.jpg']
export const fallbackCover = (id: string) => illustrative[[...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % illustrative.length]

