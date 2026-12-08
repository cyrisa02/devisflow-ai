import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { messages } = body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: "Messages invalides ou manquants" },
        { status: 400 },
      );
    }

    // Détecter s'il y a une image dans les messages
    const hasImage = messages.some((msg: any) => msg.image);

    // Modèle vision si image, sinon modèle texte rapide
    const model = hasImage
      ? "llama-3.2-11b-vision-preview"
      : "llama-3.3-70b-versatile";

    const systemPrompt = `Tu es un assistant expert en devis pour tous corps d'état (plomberie, électricité, maçonnerie, rénovation).
Tu analyses les problèmes décrits par les clients et tu fournis des estimations de devis claires et professionnelles.
Réponds en français, de manière structurée avec du Markdown si nécessaire.
Si une image est fournie, décris ce que tu vois et estime les travaux nécessaires.`;

    // Construire les messages au format OpenAI-compatible (Groq l'utilise)
    const apiMessages = [
      { role: "system", content: systemPrompt },
      ...messages.map((msg: any) => {
        if (msg.image) {
          return {
            role: msg.role,
            content: [
              { type: "text", text: msg.content },
              { type: "image_url", image_url: { url: msg.image } },
            ],
          };
        }
        return { role: msg.role, content: msg.content };
      }),
    ];

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model,
          messages: apiMessages,
          max_tokens: 1024,
          temperature: 0.7,
        }),
      },
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Erreur Groq:", errorText);
      return NextResponse.json(
        { error: `Erreur du service IA (${response.status})` },
        { status: 502 },
      );
    }

    const data = await response.json();
    const reply =
      data.choices?.[0]?.message?.content || "Aucune réponse générée";

    return NextResponse.json({ text: reply });
  } catch (error: any) {
    console.error("Erreur API chat:", error);
    return NextResponse.json(
      { error: error.message || "Erreur interne du serveur" },
      { status: 500 },
    );
  }
}
