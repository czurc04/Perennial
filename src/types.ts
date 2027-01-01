export const AREAS = ['Health', 'School', 'Money', 'Mind', 'People', 'Fun'] as const
export type Area = (typeof AREAS)[number]

/** Dates are local calendar days, written YYYY-MM-DD. */
export type DateString = string

/** When a task is done. With no days and not weekly, it is done once. */
export type Plan = {
  /** Weekdays it repeats on, 0 = Sunday. */
  days: number[]
  /** Done once in each week, on any day. Left out rather than false. */
  weekly?: true
}

export type Task = Plan & { id: string; text: string }

export type Milestone = {
  id: string
  text: string
  /** The day it was reached, or empty. */
  reached: DateString
}

/**
 * keep: a habit with no finish line. finish: something that gets done. number:
 * something counted. Goals saved before there were kinds have none, and are "finish".
 */
export const GOAL_KINDS = ['keep', 'finish', 'number'] as const
export type GoalKind = (typeof GOAL_KINDS)[number]

/** Where a counted goal began, is now and is headed. It can go down as well as up. */
export type Amount = { from: number; now: number; target: number; unit: string }

export type Goal = {
  id: string
  name: string
  area: Area
  kind?: GoalKind
  /** Only for number goals. */
  amount?: Amount
  why: string
  /** Minutes to spend on a normal day. */
  minutes: number
  start: DateString
  /** For a habit, the end of its first season, which is when its flower is in full bloom. */
  due: DateString
  tasks: Task[]
  milestones: Milestone[]
}

/** A single thing to do that belongs to no goal. It stays on Today until it is done. */
export type Extra = { id: string; text: string; minutes: number; added: DateString }

/** One finished task. `goal` is empty for an extra. */
export type Done = {
  task: string
  goal: string
  /** How much this added to a number goal. */
  added?: number
}

/** What was finished on one day. */
export type Day = {
  id: string
  date: DateString
  done: Done[]
  /** How many tasks there were that day. */
  of: number
}

export type CheckIn = {
  id: string
  /** The Sunday it belongs to. */
  date: DateString
  /** 1 to 10 for how each part of life felt, or 0 where it was left out. */
  rates: Record<Area, number>
  win: string
}

export type Data = {
  version: 1
  goals: Goal[]
  extras: Extra[]
  days: Day[]
  checkIns: CheckIn[]
}
