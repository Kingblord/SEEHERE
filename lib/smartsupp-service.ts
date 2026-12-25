interface SmartsuppAPI {
  (method: string, ...args: unknown[]): void
  vid?: string
}

declare global {
  interface Window {
    smartsupp?: SmartsuppAPI
  }
}

export class SmartsuppService {
  private static instance: SmartsuppService
  private isLoaded = false
  private loadPromise: Promise<void> | null = null

  private constructor() {}

  static getInstance(): SmartsuppService {
    if (!SmartsuppService.instance) {
      SmartsuppService.instance = new SmartsuppService()
    }
    return SmartsuppService.instance
  }

  async waitForSmartsupp(): Promise<void> {
    if (this.isLoaded) return Promise.resolve()

    if (this.loadPromise) return this.loadPromise

    this.loadPromise = new Promise((resolve) => {
      const checkSmartsupp = () => {
        if (typeof window.smartsupp === "function") {
          this.isLoaded = true
          resolve()
        } else {
          setTimeout(checkSmartsupp, 100)
        }
      }
      checkSmartsupp()
    })

    return this.loadPromise
  }

  async openChat(context?: {
    message?: string
    userInfo?: { name?: string; email?: string }
    tags?: string[]
    attributes?: Record<string, any>
  }): Promise<void> {
    try {
      await this.waitForSmartsupp()

      if (typeof window.smartsupp !== "function") {
        console.warn("Smartsupp widget not loaded")
        return
      }

      // Set visitor information if provided
      if (context?.userInfo) {
        if (context.userInfo.name) {
          window.smartsupp("name", context.userInfo.name)
        }
        if (context.userInfo.email) {
          window.smartsupp("email", context.userInfo.email)
        }
      }

      // Smartsupp has no tag API; expose tags and attributes as custom visitor variables
      const variables: Record<string, any> = {
        ...(context?.attributes || {}),
      }
      if (context?.tags && context.tags.length > 0) {
        variables.Tags = context.tags
      }
      if (Object.keys(variables).length > 0) {
        window.smartsupp("variables", variables)
      }

      // Open the chat widget
      window.smartsupp("chat:open")

      // Pre-fill the message box (does not send)
      if (context?.message) {
        window.smartsupp("chat:message", context.message)
      }
    } catch (error) {
      console.error("Error opening Smartsupp chat:", error)
    }
  }

  async sendMessage(message: string): Promise<void> {
    try {
      await this.waitForSmartsupp()
      if (typeof window.smartsupp === "function") {
        window.smartsupp("chat:send", message)
      }
    } catch (error) {
      console.error("Error sending Smartsupp message:", error)
    }
  }

  async closeChat(): Promise<void> {
    try {
      await this.waitForSmartsupp()
      if (typeof window.smartsupp === "function") {
        window.smartsupp("chat:close")
      }
    } catch (error) {
      console.error("Error closing Smartsupp chat:", error)
    }
  }

  async hideWidget(): Promise<void> {
    try {
      await this.waitForSmartsupp()
      if (typeof window.smartsupp === "function") {
        window.smartsupp("chat:hide")
      }
    } catch (error) {
      console.error("Error hiding Smartsupp widget:", error)
    }
  }

  async showWidget(): Promise<void> {
    try {
      await this.waitForSmartsupp()
      if (typeof window.smartsupp === "function") {
        window.smartsupp("chat:show")
      }
    } catch (error) {
      console.error("Error showing Smartsupp widget:", error)
    }
  }
}

export const smartsuppService = SmartsuppService.getInstance()
