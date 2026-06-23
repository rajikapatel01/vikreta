-- Update dealer stats after training completion
CREATE OR REPLACE FUNCTION update_dealer_stats(
  p_dealer_id UUID,
  p_score INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  v_count INTEGER;
  v_avg DECIMAL(5,2);
BEGIN
  -- Calculate new stats
  SELECT
    COUNT(*),
    COALESCE(AVG(score), 0)
  INTO v_count, v_avg
  FROM dealer_assignments
  WHERE dealer_id = p_dealer_id
    AND status IN ('passed', 'failed', 'completed');

  -- Update dealer record
  UPDATE dealers SET
    total_trainings_completed = v_count,
    average_score = v_avg,
    last_trained_at = NOW()
  WHERE id = p_dealer_id;
END;
$$;
