-- Production backfill script for task_cost_summaries
-- This script creates cost summaries for completed tasks that have confirmed_hours but no cost_summary

-- Step 1: Insert cost summaries for all completed tasks with confirmed_hours but no cost_summary
INSERT INTO task_cost_summaries (task_id, total_hours, total_cost, breakdown, last_updated_at, created_at)
SELECT 
  t.id AS task_id,
  COALESCE(t.confirmed_hours::numeric, 0) AS total_hours,
  -- Calculate total cost: confirmed_hours × owner's hourly rate at completion time
  COALESCE(t.confirmed_hours::numeric, 0) * COALESCE(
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
  ) AS total_cost,
  -- Create breakdown JSON with owner info
  jsonb_build_object(
    t.owner_id,
    jsonb_build_object(
      'name', CONCAT(u.first_name, ' ', u.last_name),
      'hours', COALESCE(t.confirmed_hours::numeric, 0),
      'rate', COALESCE(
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
      ),
      'cost', COALESCE(t.confirmed_hours::numeric, 0) * COALESCE(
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
      ),
      'role', 'Owner'
    )
  ) AS breakdown,
  NOW() AS last_updated_at,
  NOW() AS created_at
FROM tasks t
INNER JOIN users u ON t.owner_id = u.id
LEFT JOIN task_cost_summaries tcs ON t.id = tcs.task_id
WHERE t.completed = true
  AND t.confirmed_hours IS NOT NULL
  AND tcs.task_id IS NULL;

-- Step 2: Verify the results
SELECT 
  COUNT(*) as total_cost_summaries_created,
  SUM(total_hours) as total_hours_sum,
  SUM(total_cost) as total_cost_sum
FROM task_cost_summaries
WHERE created_at >= NOW() - INTERVAL '1 minute';
