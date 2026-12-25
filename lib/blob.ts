import { put } from "@vercel/blob"

export async function uploadToBlob(file: File, fileName: string): Promise<string> {
  try {
    const response = await put(fileName, file, {
      access: "public",
    })

    return response.url
  } catch (error) {
    console.error("Error uploading to Vercel Blob:", error)
    throw error
  }
}
