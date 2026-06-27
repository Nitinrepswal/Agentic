import { Annotation } from "@langchain/langgraph";

export interface Chunk {
  id: string;
  text: string;
  index: number;
}

export interface RetrievedChunk {
  text: string;
  score: number;
}

export const GraphAnnotation = Annotation.Root({
  documentText: Annotation<string>({
    reducer: (a, b) => (b !== undefined ? b : a),
    default: () => "",
  }),
  documentName: Annotation<string>({
    reducer: (a, b) => (b !== undefined ? b : a),
    default: () => "",
  }),
  query: Annotation<string>({
    reducer: (a, b) => (b !== undefined ? b : a),
    default: () => "",
  }),
  chunkSize: Annotation<number>({
    reducer: (a, b) => (b !== undefined ? b : a),
    default: () => 500,
  }),
  chunkOverlap: Annotation<number>({
    reducer: (a, b) => (b !== undefined ? b : a),
    default: () => 50,
  }),
  topK: Annotation<number>({
    reducer: (a, b) => (b !== undefined ? b : a),
    default: () => 3,
  }),
  chunks: Annotation<Chunk[]>({
    reducer: (a, b) => (b !== undefined ? b : a),
    default: () => [],
  }),
  embeddingsCount: Annotation<number>({
    reducer: (a, b) => (b !== undefined ? b : a),
    default: () => 0,
  }),
  sampleEmbedding: Annotation<number[]>({
    reducer: (a, b) => (b !== undefined ? b : a),
    default: () => [],
  }),
  retrievedContext: Annotation<RetrievedChunk[]>({
    reducer: (a, b) => (b !== undefined ? b : a),
    default: () => [],
  }),
  generatedAnswer: Annotation<string>({
    reducer: (a, b) => (b !== undefined ? b : a),
    default: () => "",
  }),
  currentStep: Annotation<string>({
    reducer: (a, b) => (b !== undefined ? b : a),
    default: () => "idle",
  }),
  logs: Annotation<string[]>({
    reducer: (a, b) => a.concat(b),
    default: () => [],
  }),
});
