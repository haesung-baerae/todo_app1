import { useState, useEffect } from 'react';
import { supabase, Todo } from './lib/supabase';
import type { User } from '@supabase/supabase-js';
import Auth from './Auth';
import { Plus, Trash2, Check } from 'lucide-react';

export default function App() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    // get current user and subscribe to auth changes
    let sub: any;
    (async () => {
      const {
        data: { user: currentUser },
      } = await supabase.auth.getUser();
      setUser(currentUser ?? null);
      // subscribe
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
    if (user) fetchTodos();
    else {
      setTodos([]);
      setLoading(false);
    }
  }, [user]);

  async function fetchTodos() {
    setLoading(true);
    if (!user) {
      setTodos([]);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('todos')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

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
      .insert({ title: trimmed, is_done: false, user_id: user.id })
      .select()
      .single();

    if (!error && data) {
      setTodos((prev) => [data, ...prev]);
      setNewTitle('');
    }
    setAdding(false);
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

  const doneCnt = todos.filter((t) => t.is_done).length;

  if (!user) return <Auth />;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-start justify-center pt-16 px-4">
      <div className="w-full max-w-md">
        {/* Header */}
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

        {/* Add form */}
        <form onSubmit={addTodo} className="flex gap-2 mb-6">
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
        </form>

        {/* Todo list */}
        <div className="space-y-2">
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="h-6 w-6 rounded-full border-2 border-blue-400 border-t-transparent animate-spin" />
            </div>
          ) : todos.length === 0 ? (
            <div className="py-16 text-center text-slate-400 text-sm">
              아직 할 일이 없습니다. 위에서 추가해보세요!
            </div>
          ) : (
            todos.map((todo) => (
              <div
                key={todo.id}
                className={`group flex items-center gap-3 rounded-xl border bg-white px-4 py-3.5 shadow-sm transition-all duration-200 ${
                  todo.is_done ? 'border-slate-100 opacity-60' : 'border-slate-200 hover:border-blue-200 hover:shadow-md'
                }`}
              >
                {/* Checkbox */}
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

                {/* Title */}
                <span
                  className={`flex-1 text-sm transition-colors ${
                    todo.is_done ? 'line-through text-slate-400' : 'text-slate-700'
                  }`}
                >
                  {todo.title}
                </span>

                {/* Delete */}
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

        {/* Footer clear */}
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
