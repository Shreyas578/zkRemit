import Groq from 'groq-sdk';

const groqClient = new Groq({
  apiKey: import.meta.env.VITE_GROQ_API_KEY,
  dangerouslyAllowBrowser: true,
});

export interface ComplianceInput {
  corridor: string;
  amount: string;
  txHash: string;
  timestamp: string;
}

export async function getComplianceReport(input: ComplianceInput): Promise<string> {
  if (!import.meta.env.VITE_GROQ_API_KEY) {
    // Offline fallback if no API key set
    return `[Compliance AI Offline] Transaction ${input.txHash.substring(0, 8)}... processed via ${input.corridor}. ZK-Proof verified on-chain. No AI assessment available — add VITE_GROQ_API_KEY to enable.`;
  }

  const prompt = `You are a financial compliance AI officer for zkRemit, a zero-knowledge cross-border remittance protocol on the Stellar blockchain.

A private transfer has just been submitted and the ZK-Proof has been verified on-chain. Based ONLY on the non-sensitive metadata below, provide a concise 2-sentence regulatory compliance risk assessment.

Transaction Metadata (non-sensitive, amount is hidden by ZK-proof):
- Remittance Corridor: ${input.corridor}
- Amount Range (USDC): ~${input.amount} USDC (exact amount is hidden on-chain via ZK commitment)
- Transaction Hash: ${input.txHash}
- Timestamp: ${input.timestamp}
- ZK Proof Status: VERIFIED ON-CHAIN (UltraHonk)
- KYC Status: ZK-Proved (identity not revealed)

Provide your response in this format:
Risk Level: [LOW / MEDIUM / HIGH]
Assessment: [Your 2-sentence assessment]`;

  const completion = await groqClient.chat.completions.create({
    messages: [{ role: 'user', content: prompt }],
    model: 'llama-3.1-8b-instant',
    max_tokens: 150,
    temperature: 0.3,
  });

  return completion.choices[0]?.message?.content || 'Assessment unavailable.';
}
