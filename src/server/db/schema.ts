import {
  mysqlTable,
  char,
  varchar,
  text,
  int,
  boolean,
  timestamp,
  date,
  time,
  datetime,
  mysqlEnum,
  index,
  uniqueIndex,
} from 'drizzle-orm/mysql-core'
import { relations } from 'drizzle-orm'

// ============ USERS ============
export const users = mysqlTable(
  'users',
  {
    id: char('id', { length: 36 }).primaryKey(), // UUID
    google_id: varchar('google_id', { length: 255 }).notNull().unique(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    name: varchar('name', { length: 255 }),
    profile_picture_url: varchar('profile_picture_url', { length: 500 }),
    role: mysqlEnum('role', ['teacher', 'admin']).notNull().default('teacher'),
    created_at: timestamp('created_at').notNull().defaultNow(),
    updated_at: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
    is_active: boolean('is_active').notNull().default(true),
  },
  (table) => ({
    idx_role: index('idx_users_role').on(table.role),
    idx_created_at: index('idx_users_created_at').on(table.created_at),
  }),
)

// ============ COURSES ============
export const courses = mysqlTable(
  'courses',
  {
    id: char('id', { length: 36 }).primaryKey(), // UUID
    instructor_id: char('instructor_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 255 }).notNull(),
    description: text('description'),
    date: date('date', { mode: 'string' }).notNull(), // YYYY-MM-DD
    start_time: time('start_time').notNull(), // HH:MM:SS
    duration_minutes: int('duration_minutes').notNull(), // 30-120
    session_code: varchar('session_code', { length: 20 }).notNull().unique(),
    allow_anonymous: boolean('allow_anonymous').notNull().default(false),
    status: mysqlEnum('status', ['draft', 'active', 'completed']).notNull().default('draft'),
    created_at: timestamp('created_at').notNull().defaultNow(),
    updated_at: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
    deleted_at: timestamp('deleted_at'), // soft-delete
    version: int('version').notNull().default(1), // optimistic locking
  },
  (table) => ({
    idx_instructor_id: index('idx_courses_instructor_id').on(table.instructor_id),
    idx_session_code: uniqueIndex('idx_courses_session_code').on(table.session_code),
    idx_status: index('idx_courses_status').on(table.status),
    idx_date: index('idx_courses_date').on(table.date),
    idx_deleted_at: index('idx_courses_deleted_at').on(table.deleted_at),
  }),
)

// ============ COURSE SESSIONS ============
export const courseSessions = mysqlTable(
  'course_sessions',
  {
    id: char('id', { length: 36 }).primaryKey(), // UUID
    course_id: char('course_id', { length: 36 })
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    session_start_time: datetime('session_start_time').notNull(),
    session_end_time: datetime('session_end_time'),
    is_active: boolean('is_active').notNull().default(true),
    created_at: timestamp('created_at').notNull().defaultNow(),
    updated_at: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
    deleted_at: timestamp('deleted_at'), // soft-delete
  },
  (table) => ({
    idx_course_id: index('idx_course_sessions_course_id').on(table.course_id),
    idx_is_active: index('idx_course_sessions_is_active').on(table.is_active),
    idx_start_time: index('idx_course_sessions_start_time').on(table.session_start_time),
  }),
)

// ============ JOIN CODES ============
export const joinCodes = mysqlTable(
  'join_codes',
  {
    id: char('id', { length: 36 }).primaryKey(), // UUID
    session_id: char('session_id', { length: 36 })
      .notNull()
      .references(() => courseSessions.id, { onDelete: 'cascade' }),
    code: varchar('code', { length: 50 }).notNull(), // e.g., "MATH-101"
    is_custom: boolean('is_custom').notNull().default(false),
    status: mysqlEnum('status', ['active', 'revoked']).notNull().default('active'),
    generated_at: timestamp('generated_at').notNull().defaultNow(),
    revoked_at: timestamp('revoked_at'),
    created_by: char('created_by', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    usage_count: int('usage_count').notNull().default(0),
    updated_at: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (table) => ({
    idx_session_id: index('idx_join_codes_session_id').on(table.session_id),
    idx_unique_code: uniqueIndex('idx_join_codes_unique').on(table.session_id, table.code),
    idx_status: index('idx_join_codes_status').on(table.status),
    idx_created_by: index('idx_join_codes_created_by').on(table.created_by),
  }),
)

// ============ PARTICIPANTS ============
export const participants = mysqlTable(
  'participants',
  {
    id: char('id', { length: 36 }).primaryKey(), // UUID
    session_id: char('session_id', { length: 36 })
      .notNull()
      .references(() => courseSessions.id, { onDelete: 'cascade' }),
    join_code_id: char('join_code_id', { length: 36 }).references(() => joinCodes.id, {
      onDelete: 'set null',
    }), // nullable
    join_method: mysqlEnum('join_method', ['code', 'link']).notNull(),
    name: varchar('name', { length: 255 }), // nullable for anonymous
    join_timestamp: datetime('join_timestamp').notNull(),
    leave_timestamp: datetime('leave_timestamp'),
    is_active: boolean('is_active').notNull().default(true),
    created_at: timestamp('created_at').notNull().defaultNow(),
    updated_at: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (table) => ({
    idx_session_id: index('idx_participants_session_id').on(table.session_id),
    idx_join_code_id: index('idx_participants_join_code_id').on(table.join_code_id),
    idx_join_method: index('idx_participants_join_method').on(table.join_method),
    idx_is_active: index('idx_participants_is_active').on(table.is_active),
  }),
)

// ============ STATUS EVENTS (append-only log) ============
export const statusEvents = mysqlTable(
  'status_events',
  {
    id: char('id', { length: 36 }).primaryKey(), // UUID
    participant_id: char('participant_id', { length: 36 })
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    status: mysqlEnum('status', ['red', 'yellow', 'green']).notNull(),
    triggered_at: datetime('triggered_at').notNull(),
    auto_reset_at: datetime('auto_reset_at').notNull(), // triggered_at + 5min
    is_reset: boolean('is_reset').notNull().default(false),
    created_at: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => ({
    idx_participant_id: index('idx_status_events_participant_id').on(table.participant_id),
    idx_status: index('idx_status_events_status').on(table.status),
    idx_triggered_at: index('idx_status_events_triggered_at').on(table.triggered_at),
    idx_is_reset: index('idx_status_events_is_reset').on(table.is_reset),
  }),
)

// ============ SESSION DASHBOARD (denormalized view) ============
export const sessionDashboard = mysqlTable(
  'session_dashboard',
  {
    id: char('id', { length: 36 }).primaryKey(), // UUID
    session_id: char('session_id', { length: 36 })
      .notNull()
      .unique()
      .references(() => courseSessions.id, { onDelete: 'cascade' }),
    red_count: int('red_count').notNull().default(0),
    yellow_count: int('yellow_count').notNull().default(0),
    green_count: int('green_count').notNull().default(0),
    total_participants: int('total_participants').notNull().default(0),
    active_participants: int('active_participants').notNull().default(0),
    elapsed_seconds: int('elapsed_seconds').notNull().default(0),
    last_updated: timestamp('last_updated').notNull().defaultNow(),
    version: int('version').notNull().default(1), // optimistic locking
  },
  (table) => ({
    idx_session_id: uniqueIndex('idx_session_dashboard_session_id').on(table.session_id),
    idx_last_updated: index('idx_session_dashboard_last_updated').on(table.last_updated),
  }),
)

// ============ SESSION SUMMARIES ============
export const sessionSummaries = mysqlTable(
  'session_summaries',
  {
    id: char('id', { length: 36 }).primaryKey(), // UUID
    session_id: char('session_id', { length: 36 })
      .notNull()
      .unique()
      .references(() => courseSessions.id, { onDelete: 'cascade' }),
    total_participants: int('total_participants').notNull(),
    participants_via_link: int('participants_via_link').notNull().default(0),
    participants_via_code: int('participants_via_code').notNull().default(0),
    codes_generated_count: int('codes_generated_count').notNull().default(0),
    codes_revoked_count: int('codes_revoked_count').notNull().default(0),
    final_red_count: int('final_red_count').notNull().default(0),
    final_yellow_count: int('final_yellow_count').notNull().default(0),
    final_green_count: int('final_green_count').notNull().default(0),
    duration_seconds: int('duration_seconds').notNull(),
    created_at: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => ({
    idx_session_id: uniqueIndex('idx_session_summaries_session_id').on(table.session_id),
    idx_created_at: index('idx_session_summaries_created_at').on(table.created_at),
  }),
)

// ============ RELATIONS (for type safety) ============
export const userRelations = relations(users, ({ many }) => ({
  courses: many(courses),
  joinCodes: many(joinCodes),
}))

export const courseRelations = relations(courses, ({ one, many }) => ({
  instructor: one(users, { fields: [courses.instructor_id], references: [users.id] }),
  sessions: many(courseSessions),
}))

export const courseSessionRelations = relations(courseSessions, ({ one, many }) => ({
  course: one(courses, { fields: [courseSessions.course_id], references: [courses.id] }),
  participants: many(participants),
  joinCodes: many(joinCodes),
  dashboard: one(sessionDashboard),
  summary: one(sessionSummaries),
}))

export const joinCodeRelations = relations(joinCodes, ({ one, many }) => ({
  session: one(courseSessions, { fields: [joinCodes.session_id], references: [courseSessions.id] }),
  creator: one(users, { fields: [joinCodes.created_by], references: [users.id] }),
  participants: many(participants),
}))

export const participantRelations = relations(participants, ({ one, many }) => ({
  session: one(courseSessions, { fields: [participants.session_id], references: [courseSessions.id] }),
  joinCode: one(joinCodes, { fields: [participants.join_code_id], references: [joinCodes.id] }),
  statusEvents: many(statusEvents),
}))

export const statusEventRelations = relations(statusEvents, ({ one }) => ({
  participant: one(participants, { fields: [statusEvents.participant_id], references: [participants.id] }),
}))

export const sessionDashboardRelations = relations(sessionDashboard, ({ one }) => ({
  session: one(courseSessions, { fields: [sessionDashboard.session_id], references: [courseSessions.id] }),
}))

export const sessionSummaryRelations = relations(sessionSummaries, ({ one }) => ({
  session: one(courseSessions, { fields: [sessionSummaries.session_id], references: [courseSessions.id] }),
}))