import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, children } from '@nozbe/watermelondb/decorators';
import type { Query } from '@nozbe/watermelondb';
import type Todo from './Todo';

export default class TodoList extends Model {
  static table = 'todo_lists';

  static associations = {
    todos: { type: 'has_many' as const, foreignKey: 'list_id' },
  };

  @field('name')                   name!: string;
  @field('color_hex')              colorHex!: string;
  @field('icon')                   icon!: string;
  /** Local URI or remote URL. Empty string means no background photo. */
  @field('background_photo_uri')   backgroundPhotoUri!: string;
  @field('sort_order')             sortOrder!: number;
  @field('is_archived')            isArchived!: boolean;

  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at')           updatedAt!: Date;

  @children('todos') todos!: Query<Todo>;

  get hasBackground(): boolean {
    return this.backgroundPhotoUri.length > 0;
  }
}
