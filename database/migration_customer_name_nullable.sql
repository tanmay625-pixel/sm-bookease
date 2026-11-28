-- ============================================================
-- Migration: Make customer name nullable for frictionless booking
-- Run this in your Supabase SQL Editor.
-- ============================================================

-- Allow customers to be created with phone only (name = null).
-- When the customer subsequently logs into the customer portal,
-- the app detects that name is null and prompts them to set their real name.
ALTER TABLE customers ALTER COLUMN name DROP NOT NULL;
