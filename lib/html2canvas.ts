// This is a placeholder for the html2canvas library
// In a real project, you would install the library via npm
// and import it directly in your components

declare global {
  interface Window {
    html2canvas: any
  }
}

// Mock implementation for the preview environment
const html2canvas = async (element: HTMLElement) => {
  // In the preview environment, we'll just return a canvas with the dimensions of the element
  const canvas = document.createElement("canvas")
  canvas.width = element.offsetWidth
  canvas.height = element.offsetHeight

  // Get the context and draw a placeholder
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#ffffff"
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = "#000000"
    ctx.font = "16px Arial"
    ctx.fillText("Receipt Preview (Screenshot functionality)", 20, 40)
  }

  return canvas
}

export default typeof window !== "undefined" && window.html2canvas ? window.html2canvas : html2canvas
