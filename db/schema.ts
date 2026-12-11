import {sqliteTable,text,integer} from 'drizzle-orm/sqlite-core';
import {sql} from 'drizzle-orm';
export const catalog=sqliteTable('catalog',{id:integer('id').primaryKey(),body:text('body').notNull(),updatedAt:text('updated_at').notNull()});
export const orders=sqliteTable('orders',{id:text('id').primaryKey(),session:text('session').notNull(),body:text('body').notNull(),total:integer('total').notNull(),status:text('status').notNull(),paymentId:text('payment_id'),holdExpiresAt:text('hold_expires_at'),stockCommitted:integer('stock_committed').notNull().default(0),createdAt:text('created_at').default(sql`CURRENT_TIMESTAMP`)});
export const inventory=sqliteTable('inventory',{sku:text('sku').primaryKey(),stock:integer('stock').notNull(),held:integer('held').notNull().default(0)});
export const reviews=sqliteTable('reviews',{id:text('id').primaryKey(),product:text('product').notNull(),name:text('name').notNull(),rating:integer('rating').notNull(),body:text('body').notNull(),images:text('images').notNull().default('[]'),imagesBytes:integer('images_bytes').notNull().default(0),createdAt:text('created_at').default(sql`CURRENT_TIMESTAMP`)});
