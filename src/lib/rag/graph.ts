import { StateGraph, START, END } from "@langchain/langgraph";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { GoogleGenerativeAIEmbeddings, ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { Pinecone } from "@pinecone-database/pinecone";
import { GraphAnnotation, Chunk, RetrievedChunk } from "./state";

// Static in-memory mock vector database for fallback sandbox execution
// Key: sessionKey (userId + "_" + documentName), Value: List of vectorized chunks
const mockVectorStore = new Map<string, Array<{ id: string; text: string; index: number; embedding: number[] }>>();

// Helper to determine if we should execute in Sandbox/Mock Mode
export function getExecutionMode() {
  const hasGemini = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "your-gemini-api-key-here";
  const hasPinecone = process.env.PINECONE_API_KEY && process.env.PINECONE_API_KEY !== "your-pinecone-api-key-here" && process.env.PINECONE_INDEX;
  
  return {
    isMock: !hasGemini || !hasPinecone,
    hasGemini: !!hasGemini,
    hasPinecone: !!hasPinecone
  };
}

// Generate deterministic high-quality vector embeddings for mock visualization (128 dimensions)
export function getMockEmbedding(text: string, dimensions = 128): number[] {
  const vector: number[] = [];
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  
  for (let i = 0; i < dimensions; i++) {
    const seed = Math.sin(hash + i) * 10000;
    vector.push(parseFloat((seed - Math.floor(seed)).toFixed(6)));
  }
  
  // Normalize vector to ensure dot product represents cosine similarity
  let magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
  if (magnitude === 0) magnitude = 1;
  return vector.map(val => parseFloat((val / magnitude).toFixed(6)));
}

// Calculates cosine similarity between two vectors
export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (vecA.length !== vecB.length) return 0;
  let dotProduct = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
  }
  return parseFloat(dotProduct.toFixed(4));
}

// --- NODE IMPLEMENTATIONS ---

// 1. Ingestion Agent
async function ingestionNode(state: typeof GraphAnnotation.State, config?: any) {
  const userId = config?.configurable?.userId || "guest";
  const sessionKey = `${userId}_${state.documentName}`;
  const mode = getExecutionMode();
  
  const newLogs: string[] = ["📥 [Ingestion Agent] Starting document ingestion workflow..."];
  
  // Split Document
  newLogs.push(`📝 Splitting document "${state.documentName}" using RecursiveCharacterTextSplitter (Size: ${state.chunkSize}, Overlap: ${state.chunkOverlap})...`);
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: state.chunkSize,
    chunkOverlap: state.chunkOverlap,
  });
  
  const splitDocs = await splitter.splitText(state.documentText);
  const chunks: Chunk[] = splitDocs.map((text, i) => ({
    id: `${state.documentName}_chunk_${i}`,
    text,
    index: i,
  }));
  
  newLogs.push(`✂️ Successfully generated ${chunks.length} semantic chunks.`);
  
  let sampleEmbedding: number[] = [];
  
  if (mode.isMock) {
    newLogs.push("🛡️ [Mock Mode Activated] Generating local high-dimensional vector embeddings...");
    
    const mockChunks = chunks.map(chunk => {
      const embedding = getMockEmbedding(chunk.text);
      if (chunk.index === 0) {
        sampleEmbedding = embedding;
      }
      return { ...chunk, embedding };
    });
    
    mockVectorStore.set(sessionKey, mockChunks);
    newLogs.push(`💾 Stored ${mockChunks.length} vectors in local in-memory mock store.`);
  } else {
    try {
      newLogs.push("⚡ Generating real vector embeddings via Google GenAI (text-embedding-004)...");
      const embeddings = new GoogleGenerativeAIEmbeddings({
        modelName: "text-embedding-004",
        apiKey: process.env.GEMINI_API_KEY,
      });
      
      const pinecone = new Pinecone({
        apiKey: process.env.PINECONE_API_KEY!,
      });
      const index = pinecone.index(process.env.PINECONE_INDEX!);
      
      // Batch embedding generation to stay safe with rate limits
      const texts = chunks.map(c => c.text);
      const vectors = await embeddings.embedDocuments(texts);
      if (vectors.length > 0) {
        sampleEmbedding = vectors[0];
      }
      
      newLogs.push("☁️ Upserting embeddings and metadata to Pinecone Index...");
      const pineconeRecords = chunks.map((chunk, i) => ({
        id: chunk.id,
        values: vectors[i],
        metadata: {
          text: chunk.text,
          documentName: state.documentName,
          userId,
          index: chunk.index,
        },
      }));
      
      // Upsert in batches of 100
      const batchSize = 100;
      for (let i = 0; i < pineconeRecords.length; i += batchSize) {
        const batch = pineconeRecords.slice(i, i + batchSize);
        await index.upsert({ records: batch });
      }
      
      newLogs.push(`✅ Uploaded ${pineconeRecords.length} embeddings to Pinecone index: "${process.env.PINECONE_INDEX}".`);
    } catch (error: any) {
      newLogs.push(`⚠️ Real ingestion failed: ${error.message}. Falling back to Mock Mode...`);
      const mockChunks = chunks.map(chunk => {
        const embedding = getMockEmbedding(chunk.text);
        if (chunk.index === 0) {
          sampleEmbedding = embedding;
        }
        return { ...chunk, embedding };
      });
      mockVectorStore.set(sessionKey, mockChunks);
      newLogs.push(`💾 Fallback: Stored ${mockChunks.length} vectors in local in-memory mock store.`);
    }
  }
  
  newLogs.push("🎉 Document Ingestion Step Complete!");
  
  return {
    chunks,
    embeddingsCount: chunks.length,
    sampleEmbedding,
    logs: newLogs,
    currentStep: "retrieval",
  };
}

// 2. Retrieval Agent
async function retrievalNode(state: typeof GraphAnnotation.State, config?: any) {
  const userId = config?.configurable?.userId || "guest";
  const sessionKey = `${userId}_${state.documentName}`;
  const mode = getExecutionMode();
  
  const newLogs: string[] = ["🔍 [Retrieval Agent] Initiating semantic search for user query..."];
  newLogs.push(`❓ User Query: "${state.query}"`);
  
  let retrievedContext: RetrievedChunk[] = [];
  
  if (mode.isMock) {
    newLogs.push("🛡️ [Mock Mode Activated] Finding relevant chunks using local Cosine Similarity...");
    const queryVector = getMockEmbedding(state.query);
    const documentChunks = mockVectorStore.get(sessionKey) || [];
    
    if (documentChunks.length === 0) {
      newLogs.push("⚠️ No document chunks found in local store. Did you ingest the document first?");
    } else {
      const matches = documentChunks.map(chunk => {
        const score = cosineSimilarity(queryVector, chunk.embedding);
        return { text: chunk.text, score };
      });
      
      // Sort descending and slice topK
      matches.sort((a, b) => b.score - a.score);
      retrievedContext = matches.slice(0, state.topK);
      newLogs.push(`🎯 Located top ${retrievedContext.length} matches in local database.`);
      retrievedContext.forEach((m, idx) => {
        newLogs.push(`   Rank #${idx + 1}: Similarity Score = ${m.score} | Preview: "${m.text.substring(0, 60)}..."`);
      });
    }
  } else {
    try {
      newLogs.push("⚡ Vectorizing user query via Google GenAI (text-embedding-004)...");
      const embeddings = new GoogleGenerativeAIEmbeddings({
        modelName: "text-embedding-004",
        apiKey: process.env.GEMINI_API_KEY,
      });
      const queryVector = await embeddings.embedQuery(state.query);
      
      newLogs.push("☁️ Performing similarity search in Pinecone database...");
      const pinecone = new Pinecone({
        apiKey: process.env.PINECONE_API_KEY!,
      });
      const index = pinecone.index(process.env.PINECONE_INDEX!);
      
      const queryResponse = await index.query({
        vector: queryVector,
        topK: state.topK,
        includeMetadata: true,
        filter: {
          userId: { $eq: userId },
          documentName: { $eq: state.documentName }
        }
      });
      
      retrievedContext = (queryResponse.matches || []).map(match => ({
        text: (match.metadata?.text as string) || "",
        score: match.score || 0,
      }));
      
      newLogs.push(`🎯 Retrieved top ${retrievedContext.length} results from Pinecone.`);
      retrievedContext.forEach((m, idx) => {
        newLogs.push(`   Rank #${idx + 1}: Score = ${m.score.toFixed(4)} | Preview: "${m.text.substring(0, 60)}..."`);
      });
    } catch (error: any) {
      newLogs.push(`⚠️ Pinecone query failed: ${error.message}. Falling back to local Mock Retrieval...`);
      const queryVector = getMockEmbedding(state.query);
      const documentChunks = mockVectorStore.get(sessionKey) || [];
      const matches = documentChunks.map(chunk => {
        const score = cosineSimilarity(queryVector, chunk.embedding);
        return { text: chunk.text, score };
      });
      matches.sort((a, b) => b.score - a.score);
      retrievedContext = matches.slice(0, state.topK);
      newLogs.push(`🎯 Fallback: Located top ${retrievedContext.length} matches in local database.`);
    }
  }
  
  newLogs.push("🎉 Semantic Retrieval Step Complete!");
  
  return {
    retrievedContext,
    logs: newLogs,
    currentStep: "generation",
  };
}

// 3. Generation Agent
async function generationNode(state: typeof GraphAnnotation.State) {
  const mode = getExecutionMode();
  const newLogs: string[] = ["🤖 [Generation Agent] Synthesizing grounded response using context..."];
  
  if (!state.retrievedContext || state.retrievedContext.length === 0) {
    newLogs.push("⚠️ Warning: No retrieved context available in state. Gemini will answer without source documents.");
  }
  
  // Format Context string
  const contextString = state.retrievedContext
    .map((c, i) => `[Source Chunk #${i + 1}]\n${c.text}`)
    .join("\n\n");
    
  const promptTemplate = `You are an educational assistant. You must answer the user's question STRICTLY based on the provided retrieved document context below. If the answer cannot be found in the context, clearly explain that.

RETRIEVED DOCUMENT CONTEXT:
${contextString || "NO CONTEXT PROVIDED"}

USER QUESTION:
${state.query}

Format your response in Markdown, highlighting citations from the Source Chunks. Explain your reasoning clearly for the student.`;

  newLogs.push("📜 Formulated dynamic system prompt with context injection.");
  
  let generatedAnswer = "";
  
  if (mode.isMock) {
    newLogs.push("🛡️ [Mock Mode Activated] Generating simulated grounded response based on context matches...");
    
    // Simulate generation latency
    await new Promise(r => setTimeout(r, 1000));
    
    if (state.retrievedContext && state.retrievedContext.length > 0) {
      const sourceSnippets = state.retrievedContext.map((c, idx) => `> "...${c.text.substring(0, 150)}..." *(Source Chunk #${idx + 1}, Similarity Score: ${c.score})*`).join("\n\n");
      
      generatedAnswer = `### Simulated Response (Sandbox Mode)

Here is a grounded explanation synthesized from your document chunks:

Based on the uploaded document **${state.documentName}**, we can extract the following relevant details:

${sourceSnippets}

**Educational Summary:**
The RAG pipeline successfully found these sections, matching your query *"${state.query}"*. In a full production environment, this text would be sent to Gemini 2.5 Flash to write a cohesive natural language summary. In Sandbox Mode, we directly display the matching nodes to illustrate RAG grounding.`;
    } else {
      generatedAnswer = `### Simulated Response (Sandbox Mode)

No context chunks were retrieved, so a grounded answer cannot be formulated. Please upload a document and ingest it before asking questions.`;
    }
    
    newLogs.push("✍️ Simulated response generated.");
  } else {
    try {
      newLogs.push("⚡ Sending request to Gemini 2.5 Flash model (gemini-2.5-flash)...");
      const model = new ChatGoogleGenerativeAI({
        model: "gemini-2.5-flash",
        apiKey: process.env.GEMINI_API_KEY,
        temperature: 0.2,
      });
      
      const response = await model.invoke(promptTemplate);
      generatedAnswer = typeof response.content === "string" ? response.content : JSON.stringify(response.content);
      newLogs.push("✍️ Gemini successfully generated the final response.");
    } catch (error: any) {
      newLogs.push(`⚠️ Gemini generation failed: ${error.message}. Falling back to simulated answer...`);
      generatedAnswer = `### Fallback Response (Gemini API Error)

An error occurred calling the Gemini API: *"${error.message}"*.

**Grounded Chunks Retrieved:**
${state.retrievedContext.map((c, i) => `\n**Chunk #${i + 1}**: "${c.text.substring(0, 200)}..."`).join("")}`;
    }
  }
  
  newLogs.push("🎉 RAG Flow Traversal Completed!");
  
  return {
    generatedAnswer,
    logs: newLogs,
    currentStep: "completed",
  };
}

// 4. Supervisor Routing Function (Deterministic logic based on state)
function supervisorRoute(state: typeof GraphAnnotation.State) {
  if (state.documentText && (!state.chunks || state.chunks.length === 0)) {
    return "ingestion";
  }
  
  if (state.query && (!state.retrievedContext || state.retrievedContext.length === 0)) {
    return "retrieval";
  }
  
  if (state.query && state.retrievedContext && state.retrievedContext.length > 0 && !state.generatedAnswer) {
    return "generation";
  }
  
  return "__end__";
}

// --- COMPILE THE STATE GRAPH ---

const workflow = new StateGraph(GraphAnnotation)
  .addNode("ingestion", ingestionNode)
  .addNode("retrieval", retrievalNode)
  .addNode("generation", generationNode)
  .addNode("supervisor", (state) => {
    const nextTarget = supervisorRoute(state);
    const nextTargetName = nextTarget === "__end__" ? "END" : nextTarget.toUpperCase();
    return {
      logs: [`🤖 [Supervisor] Programmatic routing checks: Next Node -> ${nextTargetName}`]
    };
  });

// Configure flow starting at supervisor
workflow.addEdge(START, "supervisor");

// Supervisor routes conditional edges
workflow.addConditionalEdges("supervisor", supervisorRoute, {
  ingestion: "ingestion",
  retrieval: "retrieval",
  generation: "generation",
  __end__: END,
});

// After any agent completes, we exit to END to enable Step-by-Step inspect/pause
workflow.addEdge("ingestion", END);
workflow.addEdge("retrieval", END);
workflow.addEdge("generation", END);

// Compile the runnable LangGraph application
export const ragGraph = workflow.compile();

/**
 * Runs the RAG graph for one step.
 * It will run starting from the current state and return the updated state.
 */
export async function runRagGraph(initialState: Partial<typeof GraphAnnotation.State>, userId: string) {
  const inputs = {
    ...initialState,
  };
  
  const result = await ragGraph.invoke(inputs, {
    configurable: { userId }
  });
  
  return result;
}
