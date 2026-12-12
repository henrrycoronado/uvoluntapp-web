/** Enlace de Google Maps que abre el punto exacto (funciona en web y abre la app en el teléfono). */
export const googleMapsUrl = (latitude: number, longitude: number) =>
  `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
