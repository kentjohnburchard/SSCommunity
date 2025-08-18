import { api } from "encore.dev/api";
import { JournalService } from "./service";
import { chat as getAIAssistantResponse, StreamMessage } from "../ai/assistant";
import { DEFAULT_USER_ID } from "../shared/constants";
import type { 
  JournalEntry,
  CreateJournalEntryRequest,
  UpdateJournalEntryRequest,
  ListJournalEntriesRequest,
  ListJournalEntriesResponse
} from "./types";

const journalService = new JournalService();

// Creates a new journal entry.
export const createEntry = api<CreateJournalEntryRequest, JournalEntry>(
  { expose: true, method: "POST", path: "/journal/entries" },
  async (req) => {
    const userId = DEFAULT_USER_ID; // Use default user since no auth
    return await journalService.createEntry(userId, req);
  }
);

// Updates an existing journal entry.
export const updateEntry = api<UpdateJournalEntryRequest, JournalEntry>(
  { expose: true, method: "PUT", path: "/journal/entries/:id" },
  async (req) => {
    const userId = DEFAULT_USER_ID; // Use default user since no auth
    return await journalService.updateEntry(userId, req);
  }
);

// Deletes a journal entry.
export const deleteEntry = api<{ id: string }, void>(
  { expose: true, method: "DELETE", path: "/journal/entries/:id" },
  async ({ id }) => {
    const userId = DEFAULT_USER_ID; // Use default user since no auth
    await journalService.deleteEntry(userId, id);
  }
);

// Retrieves a specific journal entry.
export const getEntry = api<{ id: string }, JournalEntry>(
  { expose: true, method: "GET", path: "/journal/entries/:id" },
  async ({ id }) => {
    const userId = DEFAULT_USER_ID; // Use default user since no auth
    const entry = await journalService.getEntry(userId, id);
    if (!entry) {
      throw new Error("Journal entry not found");
    }
    return entry;
  }
);

// Retrieves all journal entries for the current user.
export const listEntries = api<ListJournalEntriesRequest, ListJournalEntriesResponse>(
  { expose: true, method: "GET", path: "/journal/entries" },
  async (req) => {
    const userId = DEFAULT_USER_ID; // Use default user since no auth
    return await journalService.listEntries(userId, req);
  }
);

// Gets AI-powered insights for a journal entry.
export const getJournalEntryInsights = api.streamOut<{ id: string }, StreamMessage>(
  { expose: true, method: "POST", path: "/journal/entries/:id/insights" },
  async ({ id }, stream) => {
    const userId = DEFAULT_USER_ID;
    const entry = await journalService.getEntry(userId, id);

    if (!entry) {
      throw new Error("Journal entry not found");
    }

    const prompt = `Please provide insights for the following journal entry:\n\nTitle: ${entry.title}\n\n${entry.content}`;

    try {
      const insightStream = getAIAssistantResponse({
        message: prompt,
        context_type: 'journal'
      });

      for await (const insight of insightStream) {
        stream.send(insight);
      }
    } catch (error) {
      console.error("Failed to get AI insights", error);
      stream.send({ type: 'error', payload: "Failed to get AI insights" });
    }
  }
);
