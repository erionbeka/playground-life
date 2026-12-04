-- The previous B-tree indexed the entire trace JSON value. Large traces exceed
-- PostgreSQL's maximum B-tree index tuple size, causing valid result inserts to fail.
-- No application query uses this index; retain trace data and remove only the index.
DROP INDEX IF EXISTS public.results_metrics_traces_idx;
