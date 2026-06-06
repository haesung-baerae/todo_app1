import { useState, useEffect } from 'react';
import { supabase, Todo, Category } from './lib/supabase';
import type { User } from '@supabase/supabase-js';
import Auth from './Auth';
import { Plus, Trash2, Check, X } from 'lucide-react';

export default function App() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryId, setNewCategoryId] = useState<string | null>(null);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [categoryAdding, setCategoryAdding] = useState(false);
  const [categoryMessage, setCategoryMessage] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    let sub: any;

    (async () => {
      const {
        data: { user: currentUser },
      } = await supabase.auth.getUser();
      setUser(currentUser ?? null);

      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        setUser(session?.user ?? null);
      });
      sub = data?.subscription;
    })();

    return () => {
      if (sub && typeof sub.unsubscribe === 'function') sub.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (user) {
      fetchCategories();
      fetchTodos();
    } else {
      setTodos([]);
      setCategories([]);
      setNewCategoryId(null);
      setSelectedCategoryFilter(null);
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) fetchTodos();
  }, [user, selectedCategoryFilter]);

  useEffect(() => {
    if (!newCategoryId && categories.length > 0) {
      setNewCategoryId(categories[0].id);
    }
  }, [categories, newCategoryId]);

  async function fetchCategories() {
    if (!user) return;

    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true });

    if (!error && data) {
      setCategories(data);
    }
  }

  async function fetchTodos() {
    setLoading(true);
    if (!user) {
      setTodos([]);
      setLoading(false);
      return;
    }

    let query = supabase.from('todos').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
    if (selectedCategoryFilter) query = query.eq('category_id', selectedCategoryFilter);

    const { data, error } = await query;

    if (!error && data) {
      setTodos(data);
    }
    setLoading(false);
  }

  async function addTodo(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    if (!user) return;

    setAdding(true);
    const { data, error } = await supabase
      .from('todos')
      .insert({ title: trimmed, is_done: false, user_id: user.id, category_id: newCategoryId })
      .select()
      .single();

    if (!error && data) {
      setTodos((prev) => [data, ...prev]);
      setNewTitle('');
    }
    setAdding(false);
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    if (!user) return;

    setCategoryAdding(true);
    const { data, error } = await supabase
      .from('categories')
      .insert({ name: trimmed, user_id: user.id })
      .select()
      .single();

    if (!error && data) {
      setCategories((prev) => [data, ...prev]);
      setNewCategoryName('');
      setNewCategoryId(data.id);
      setCategoryMessage(null);
    } else if (error) {
      setCategoryMessage(error.message);
    }
    setCategoryAdding(false);
  }

  async function toggleDone(todo: Todo) {
    if (!user) return;

    const { data, error } = await supabase
      .from('todos')
      .update({ is_done: !todo.is_done })
      .eq('id', todo.id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (!error && data) {
      setTodos((prev) => prev.map((t) => (t.id === data.id ? data : t)));
    }
  }

  async function deleteTodo(id: string) {
    if (!user) return;

    const { error } = await supabase.from('todos').delete().eq('id', id).eq('user_id', user.id);
    if (!error) {
      setTodos((prev) => prev.filter((t) => t.id !== id));
    }
  }

  async function deleteCategory(id: string) {
    if (!user) return;

    const { error } = await supabase.from('categories').delete().eq('id', id).eq('user_id', user.id);
    if (!error) {
      const remaining = categories.filter((category) => category.id !== id);
      setCategories(remaining);
      if (newCategoryId === id) setNewCategoryId(remaining[0]?.id ?? null);
      if (selectedCategoryFilter === id) setSelectedCategoryFilter(null);
      setCategoryMessage(null);
      return;
    }

    setCategoryMessage(
      error.message || '카테고리를 삭제할 수 없습니다. 먼저 관련 할 일을 다른 카테고리로 이동하거나 삭제하세요.'
    );
  }

  const doneCnt = todos.filter((t) => t.is_done).length;
  const categoryMap = Object.fromEntries(categories.map((category) => [category.id, category.name]));

  if (!user) return <Auth />;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-start justify-center pt-16 px-4">
      <div className="w-full max-w-md">
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold text-slate-800 tracking-tight">My Todos</h1>
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-500">{user.email}</span>
              <button
                onClick={async () => {
                  await supabase.auth.signOut();
                }}
                className="text-sm text-slate-600 hover:text-slate-800 ml-2"
              >
                로그아웃
              </button>
            </div>
          </div>
          {!loading && (
            <p className="mt-1 text-sm text-slate-500">
              {doneCnt} / {todos.length} completed
            </p>
          )}
        </div>

        <form onSubmit={addTodo} className="mb-6 space-y-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="새 할 일 입력..."
              className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 placeholder-slate-400 shadow-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"
            />
            <button
              type="submit"
              disabled={adding || !newTitle.trim()}
              className="flex items-center gap-1.5 rounded-xl bg-blue-500 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              <Plus size={16} strokeWidth={2.5} />
              추가
            </button>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={newCategoryId ?? ''}
              onChange={(e) => setNewCategoryId(e.target.value || null)}
              className="w-40 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"
            >
              <option value="">카테고리 없음</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            <span className="text-sm text-slate-500">할 일에 카테고리를 선택하세요.</span>
          </div>
        </form>

        <div className="mb-6 rounded-3xl border border-slate-200 bg-white/80 p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">카테고리</h2>
              <p className="text-xs text-slate-500">카테고리를 추가하거나 삭제할 수 있습니다.</p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-500">
              {categories.length}개
            </span>
          </div>

          <form onSubmit={addCategory} className="flex gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="새 카테고리"
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 shadow-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"
            />
            <button
              type="submit"
              disabled={categoryAdding || !newCategoryName.trim()}
              className="rounded-xl bg-slate-800 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-slate-900 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              추가
            </button>
          </form>

          {categoryMessage && <p className="mt-3 text-xs text-red-500">{categoryMessage}</p>}

          <div className="mt-4 space-y-2">
            {categories.length === 0 ? (
              <p className="text-sm text-slate-500">카테고리가 없습니다. 먼저 추가해보세요.</p>
            ) : (
              categories.map((category) => (
                <div key={category.id} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-700">
                  <span>{category.name}</span>
                  <button
                    type="button"
                    onClick={() => deleteCategory(category.id)}
                    className="inline-flex items-center justify-center rounded-full p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 transition"
                    aria-label={`Delete ${category.name}`}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="mb-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategoryFilter(null)}
            className={`rounded-2xl border px-3 py-2 text-xs font-semibold transition ${
              selectedCategoryFilter === null
                ? 'border-blue-500 bg-blue-500 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-blue-200'
            }`}
          >
            전체
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => setSelectedCategoryFilter(category.id)}
              className={`rounded-2xl border px-3 py-2 text-xs font-semibold transition ${
                selectedCategoryFilter === category.id
                  ? 'border-blue-500 bg-blue-500 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-blue-200'
              }`}
            >
              {category.name}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="h-6 w-6 rounded-full border-2 border-blue-400 border-t-transparent animate-spin" />
            </div>
          ) : todos.length === 0 ? (
            <div className="py-16 text-center text-slate-400 text-sm">
              현재 선택된 카테고리에 해당하는 할 일이 없습니다.
            </div>
          ) : (
            todos.map((todo) => (
              <div
                key={todo.id}
                className={`group flex items-center gap-3 rounded-xl border bg-white px-4 py-3.5 shadow-sm transition-all duration-200 ${
                  todo.is_done ? 'border-slate-100 opacity-60' : 'border-slate-200 hover:border-blue-200 hover:shadow-md'
                }`}
              >
                <button
                  onClick={() => toggleDone(todo)}
                  className={`flex-shrink-0 flex items-center justify-center w-5 h-5 rounded-full border-2 transition-colors ${
                    todo.is_done
                      ? 'bg-emerald-500 border-emerald-500'
                      : 'border-slate-300 hover:border-emerald-400'
                  }`}
                >
                  {todo.is_done && <Check size={11} strokeWidth={3} className="text-white" />}
                </button>

                <div className="flex-1">
                  <div
                    className={`text-sm transition-colors ${
                      todo.is_done ? 'line-through text-slate-400' : 'text-slate-700'
                    }`}
                  >
                    {todo.title}
                  </div>
                  {todo.category_id && (
                    <div className="mt-1 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                      {categoryMap[todo.category_id] ?? '알 수 없음'}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => deleteTodo(todo.id)}
                  className="flex-shrink-0 opacity-0 group-hover:opacity-100 p-1 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>

        {doneCnt > 0 && (
          <div className="mt-6 flex justify-end">
            <button
              onClick={async () => {
                const doneIds = todos.filter((t) => t.is_done).map((t) => t.id);
                const { error } = await supabase.from('todos').delete().in('id', doneIds);
                if (!error) setTodos((prev) => prev.filter((t) => !t.is_done));
              }}
              className="text-xs text-slate-400 hover:text-red-500 transition-colors"
            >
              완료된 항목 모두 삭제
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
