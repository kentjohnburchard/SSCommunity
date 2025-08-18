-- Add a GIN index for full-text search on the messages body
CREATE INDEX CONCURRENTLY idx_messages_body_search ON messages USING GIN(to_tsvector('english', body));
