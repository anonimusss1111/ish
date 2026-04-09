// ============================================
// AI ASSISTANT SERVICE
// Secure foundation for AI-powered platform assistance
// NO API KEYS HARDCODED - Uses environment variables only
// ============================================

export type AIAssistantRole = 'worker' | 'employer' | 'admin' | 'general';
export type AIMessageType = 'user' | 'assistant' | 'system';

export interface AIMessage {
  id: string;
  role: AIMessageType;
  content: string;
  timestamp: Date;
}

export interface AIConversation {
  id: string;
  userId: string;
  messages: AIMessage[];
  context: AIAssistantRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface AIResponse {
  success: boolean;
  message?: string;
  error?: string;
  suggestions?: string[];
}

// ============================================
// AI CONFIGURATION
// ============================================

class AIConfig {
  private static instance: AIConfig;
  
  // API configuration from environment variables
  // NEVER hardcode API keys
  private config = {
    openai: {
      apiKey: import.meta.env.VITE_OPENAI_API_KEY || '',
      model: import.meta.env.VITE_OPENAI_MODEL || 'gpt-3.5-turbo',
      enabled: import.meta.env.VITE_OPENAI_ENABLED === 'true'
    },
    anthropic: {
      apiKey: import.meta.env.VITE_ANTHROPIC_API_KEY || '',
      model: import.meta.env.VITE_ANTHROPIC_MODEL || 'claude-3-sonnet',
      enabled: import.meta.env.VITE_ANTHROPIC_ENABLED === 'true'
    },
    // Fallback to mock mode if no API keys configured
    mockMode: import.meta.env.VITE_AI_MOCK_MODE === 'true'
  };

  private constructor() {}

  static getInstance(): AIConfig {
    if (!AIConfig.instance) {
      AIConfig.instance = new AIConfig();
    }
    return AIConfig.instance;
  }

  isEnabled(): boolean {
    return this.config.openai.enabled || this.config.anthropic.enabled || this.config.mockMode;
  }

  getProvider(): 'openai' | 'anthropic' | 'mock' {
    if (this.config.openai.enabled && this.config.openai.apiKey) return 'openai';
    if (this.config.anthropic.enabled && this.config.anthropic.apiKey) return 'anthropic';
    return 'mock';
  }

  getConfig() {
    return this.config;
  }
}

// ============================================
// SYSTEM PROMPTS
// ============================================

const SYSTEM_PROMPTS = {
  worker: `You are a helpful assistant for workers on the Qulay Ish job platform in Uzbekistan.
Help workers with:
- Finding suitable jobs
- Writing effective job applications
- Understanding job requirements
- Managing their profile
- Communicating with employers
- Understanding contracts

Keep responses concise, professional, and in the user's language (Uzbek, Russian, or English).
Focus only on platform-related assistance.`,

  employer: `You are a helpful assistant for employers on the Qulay Ish job platform in Uzbekistan.
Help employers with:
- Creating effective job postings
- Reviewing applications
- Finding qualified workers
- Managing contracts
- Understanding platform features
- Best practices for hiring

Keep responses concise, professional, and in the user's language (Uzbek, Russian, or English).
Focus only on platform-related assistance.`,

  admin: `You are a helpful assistant for administrators on the Qulay Ish platform.
Help with:
- Platform management
- User moderation
- Verification processes
- System monitoring
- Analytics interpretation
- Policy enforcement

Keep responses concise and professional.`,

  general: `You are a helpful assistant for the Qulay Ish job platform in Uzbekistan.
Provide general platform guidance and answer questions about features.
Keep responses concise and professional.`
};

// ============================================
// MOCK AI PROVIDER (for development/testing)
// ============================================

class MockAIProvider {
  async chat(messages: AIMessage[], context: AIAssistantRole): Promise<AIResponse> {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    const lastMessage = messages[messages.length - 1];
    const query = lastMessage.content.toLowerCase();

    // Simple keyword-based responses
    if (query.includes('job') || query.includes('ish')) {
      return {
        success: true,
        message: context === 'worker' 
          ? "To find jobs, go to the Jobs page and use filters to search by category, location, and salary. You can apply directly to jobs that match your skills."
          : "To post a job, click 'Post Job' in your dashboard. Fill in the job details, requirements, and salary. Your job will be visible to all workers immediately.",
        suggestions: [
          "How do I apply to a job?",
          "What information should I include in my profile?",
          "How do I communicate with employers?"
        ]
      };
    }

    if (query.includes('profile') || query.includes('profil')) {
      return {
        success: true,
        message: "To update your profile, go to 'My Profile' and click Edit. Make sure to add your skills, experience, and location to increase your chances of getting hired.",
        suggestions: [
          "How do I add skills to my profile?",
          "Can I upload a photo?",
          "How do I verify my account?"
        ]
      };
    }

    if (query.includes('application') || query.includes('ariza')) {
      return {
        success: true,
        message: context === 'worker'
          ? "You can view your applications in the 'My Applications' section. You'll receive notifications when employers respond to your applications."
          : "You can view all applications for your jobs in the 'Applications' section. Review each application and accept or reject candidates.",
        suggestions: [
          "How long does it take to hear back?",
          "Can I withdraw my application?",
          "How do I track application status?"
        ]
      };
    }

    if (query.includes('contract') || query.includes('shartnoma')) {
      return {
        success: true,
        message: "Contracts are created after an application is accepted. Both parties must sign the contract before work begins. You can view and manage contracts in your dashboard.",
        suggestions: [
          "How do I sign a contract?",
          "What happens after signing?",
          "Can I cancel a contract?"
        ]
      };
    }

    // Default response
    return {
      success: true,
      message: "I'm here to help you with the Qulay Ish platform. You can ask me about jobs, applications, profiles, contracts, or any platform features.",
      suggestions: [
        "How do I find jobs?",
        "How do I update my profile?",
        "How do applications work?",
        "Tell me about contracts"
      ]
    };
  }
}

// ============================================
// OPENAI PROVIDER
// ============================================

class OpenAIProvider {
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model: string) {
    this.apiKey = apiKey;
    this.model = model;
  }

  async chat(messages: AIMessage[], context: AIAssistantRole): Promise<AIResponse> {
    try {
      // In production, call OpenAI API
      // For now, return mock response
      
      // Example OpenAI API call (commented out):
      /*
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: 'system', content: SYSTEM_PROMPTS[context] },
            ...messages.map(m => ({ role: m.role, content: m.content }))
          ],
          max_tokens: 500,
          temperature: 0.7
        })
      });

      const data = await response.json();
      return {
        success: true,
        message: data.choices[0].message.content
      };
      */

      // Fallback to mock for now
      const mockProvider = new MockAIProvider();
      return await mockProvider.chat(messages, context);
    } catch (error) {
      console.error('OpenAI API error:', error);
      return {
        success: false,
        error: 'Failed to get AI response'
      };
    }
  }
}

// ============================================
// AI ASSISTANT SERVICE
// ============================================

export const aiAssistantService = {
  /**
   * Check if AI assistant is available
   */
  isAvailable(): boolean {
    return AIConfig.getInstance().isEnabled();
  },

  /**
   * Get AI provider type
   */
  getProvider(): string {
    return AIConfig.getInstance().getProvider();
  },

  /**
   * Send a message to AI assistant
   */
  async chat(
    message: string,
    conversationHistory: AIMessage[] = [],
    context: AIAssistantRole = 'general'
  ): Promise<AIResponse> {
    try {
      if (!this.isAvailable()) {
        return {
          success: false,
          error: 'AI assistant is not configured'
        };
      }

      // Add user message to history
      const newMessage: AIMessage = {
        id: Date.now().toString(),
        role: 'user',
        content: message,
        timestamp: new Date()
      };

      const messages = [...conversationHistory, newMessage];

      // Get provider
      const provider = AIConfig.getInstance().getProvider();
      const config = AIConfig.getInstance().getConfig();

      let response: AIResponse;

      switch (provider) {
        case 'openai':
          const openai = new OpenAIProvider(config.openai.apiKey, config.openai.model);
          response = await openai.chat(messages, context);
          break;

        case 'anthropic':
          // Similar to OpenAI, implement Anthropic provider
          const mock = new MockAIProvider();
          response = await mock.chat(messages, context);
          break;

        case 'mock':
        default:
          const mockProvider = new MockAIProvider();
          response = await mockProvider.chat(messages, context);
          break;
      }

      return response;
    } catch (error) {
      console.error('AI assistant error:', error);
      return {
        success: false,
        error: 'Failed to process your request'
      };
    }
  },

  /**
   * Get quick suggestions based on user role
   */
  getQuickSuggestions(role: AIAssistantRole): string[] {
    const suggestions = {
      worker: [
        "How do I find jobs in my area?",
        "How do I write a good application?",
        "What should I include in my profile?",
        "How do contracts work?"
      ],
      employer: [
        "How do I post a job?",
        "How do I review applications?",
        "How do I create a contract?",
        "What are best practices for hiring?"
      ],
      admin: [
        "How do I verify users?",
        "How do I manage disputes?",
        "How do I view platform statistics?",
        "How do I moderate content?"
      ],
      general: [
        "What is Qulay Ish?",
        "How do I sign up?",
        "What features are available?",
        "How do I get started?"
      ]
    };

    return suggestions[role] || suggestions.general;
  },

  /**
   * Generate job posting suggestions
   */
  async suggestJobPosting(category: string, description: string): Promise<AIResponse> {
    const message = `I'm posting a ${category} job. Here's my description: ${description}. Can you suggest improvements?`;
    return this.chat(message, [], 'employer');
  },

  /**
   * Generate application message suggestions
   */
  async suggestApplicationMessage(jobTitle: string, userSkills: string[]): Promise<AIResponse> {
    const message = `I'm applying for a ${jobTitle} position. My skills are: ${userSkills.join(', ')}. Can you help me write a good application message?`;
    return this.chat(message, [], 'worker');
  },

  /**
   * Get profile improvement suggestions
   */
  async suggestProfileImprovements(profileData: any): Promise<AIResponse> {
    const message = `Can you suggest improvements for my profile? Current info: ${JSON.stringify(profileData)}`;
    return this.chat(message, [], 'worker');
  }
};
