-- Simplified production backfill script for task_cost_summaries
-- Step 1: Create a temporary view with the data we need
WITH task_costs AS (
  SELECT 
    t.id AS task_id,
    t.confirmed_hours::numeric AS total_hours,
    COALESCE(
      (
        SELECT uhr.hourly_rate
        FROM user_hourly_rates uhr
        WHERE uhr.user_id = t.owner_id
          AND uhr.effective_from <= COALESCE(t.completed_at, NOW())
          AND (uhr.effective_to IS NULL OR uhr.effective_to >= COALESCE(t.completed_at, NOW()))
        ORDER BY uhr.effective_from DESC
        LIMIT 1
      ),
      0
    ) AS owner_rate,
    t.owner_id,
    CONCAT(u.first_name, ' ', u.last_name) AS owner_name
  FROM tasks t
  INNER JOIN users u ON t.owner_id = u.id
  LEFT JOIN task_cost_summaries tcs ON t.id = tcs.task_id
  WHERE t.completed = true
    AND t.confirmed_hours IS NOT NULL
    AND tcs.task_id IS NULL
)
INSERT INTO task_cost_summaries (task_id, total_hours, total_cost, breakdown, last_updated_at, created_at)
SELECT 
  task_id,
  total_hours,
  total_hours * owner_rate AS total_cost,
  json_build_object(
    owner_id::text,
    json_build_object(
      'name', owner_name,
      'hours', total_hours,
      'rate', owner_rate,
      'cost', total_hours * owner_rate,
      'role', 'Owner'
    )
  )::jsonb AS breakdown,
  NOW() AS last_updated_at,
  NOW() AS created_at
FROM task_costs;

-- Step 2: Verify the results
SELECT 
  COUNT(*) as total_cost_summaries_created,
  SUM(total_hours::numeric) as total_hours_sum,
  SUM(total_cost::numeric) as total_cost_sum
FROM task_cost_summaries
WHERE created_at >= NOW() - INTERVAL '1 minute';
