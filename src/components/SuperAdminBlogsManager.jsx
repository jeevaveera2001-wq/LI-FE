import React, { useEffect, useMemo, useState } from 'react';

export default function SuperAdminBlogsManager({ isSuperAdmin, showToast }) {
  const [customBlogs, setCustomBlogs] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('lt_custom_blogs') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch (e) {
      return [];
    }
  });

  const [archivedNewsBlogs, setArchivedNewsBlogs] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('lt_archived_news_blogs') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch (e) {
      return [];
    }
  });

  const [blogEdits, setBlogEdits] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('lt_blog_edits') || '{}');
      return saved && typeof saved === 'object' ? saved : {};
    } catch (e) {
      return {};
    }
  });

  const [deletedIds, setDeletedIds] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('lt_deleted_blog_ids') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch (e) {
      return [];
    }
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [previewBlog, setPreviewBlog] = useState(null);
  const [editingBlog, setEditingBlog] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Form state for create/edit
  const [formTitle, setFormTitle] = useState('');
  const [formGame, setFormGame] = useState('BGMI');
  const [formImage, setFormImage] = useState('');
  const [formSummary, setFormSummary] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formBacklinkLabel, setFormBacklinkLabel] = useState('Official Source');
  const [formBacklinkUrl, setFormBacklinkUrl] = useState('');

  const apiBase =
    import.meta.env.VITE_API_URL ||
    (typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? '/api'
      : 'https://li-be.onrender.com/api');

  useEffect(() => {
    fetch(`${apiBase}/ai-fetch/esports-news`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.blogs) && data.blogs.length > 0) {
          const mapped = data.blogs.map((b) => ({
            id: b.id,
            title: b.title,
            game: (b.sourceName || '').toLowerCase().includes('chess') ? 'Chess.com' : 'BGMI',
            year: String(new Date().getFullYear()),
            category: 'Official Esports News',
            image: b.coverImage,
            summary: b.excerpt,
            content: b.content,
            backlinks: b.sourceUrl ? [{ label: b.sourceName || 'Official Source', url: b.sourceUrl }] : [],
            date: b.date,
            author: b.author || 'Web Researcher'
          }));
          setArchivedNewsBlogs((prev) => {
            const seen = new Set();
            const combined = [...mapped, ...prev].filter((item) => {
              const key = (item.image || '').split('?')[0].toLowerCase().trim();
              if (!key || seen.has(key)) return false;
              seen.add(key);
              return true;
            });
            try { localStorage.setItem('lt_archived_news_blogs', JSON.stringify(combined.slice(0, 100))); } catch (e) {}
            return combined;
          });
        }
      })
      .catch(() => {});
  }, []);

  const allBlogs = useMemo(() => {
    const deletedSet = new Set(deletedIds);
    const seenImages = new Set();
    const merged = [...customBlogs, ...archivedNewsBlogs]
      .filter((b) => b && b.id && !deletedSet.has(b.id))
      .map((b) => (blogEdits[b.id] ? { ...b, ...blogEdits[b.id] } : b))
      .filter((b) => {
        const imgKey = String(b.image || '').split('?')[0].toLowerCase().trim();
        if (!imgKey || seenImages.has(imgKey)) return false;
        seenImages.add(imgKey);
        return true;
      });

    const q = searchQuery.trim().toLowerCase();
    if (!q) return merged;
    return merged.filter((b) =>
      `${b.title} ${b.game} ${b.category} ${b.summary}`.toLowerCase().includes(q)
    );
  }, [customBlogs, archivedNewsBlogs, blogEdits, deletedIds, searchQuery]);

  const notifySync = () => {
    window.dispatchEvent(new Event('lt_blogs_updated'));
  };

  const openEditModal = (blog) => {
    setEditingBlog(blog);
    setFormTitle(blog.title || '');
    setFormGame(blog.game || 'BGMI');
    setFormImage(blog.image || '');
    setFormSummary(blog.summary || '');
    setFormContent(blog.content || '');
    setFormBacklinkLabel(blog.backlinks?.[0]?.label || 'Official Source');
    setFormBacklinkUrl(blog.backlinks?.[0]?.url || '');
  };

  const openCreateModal = () => {
    setEditingBlog(null);
    setFormTitle('');
    setFormGame('BGMI');
    setFormImage('');
    setFormSummary('');
    setFormContent('');
    setFormBacklinkLabel('Official Source');
    setFormBacklinkUrl('');
    setShowCreateModal(true);
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editingBlog || !formTitle.trim() || !formImage.trim()) return;

    const updatedFields = {
      title: formTitle.trim(),
      game: formGame,
      image: formImage.trim(),
      summary: formSummary.trim(),
      content: formContent.trim(),
      backlinks: formBacklinkUrl.trim()
        ? [{ label: formBacklinkLabel.trim() || 'Official Source', url: formBacklinkUrl.trim() }]
        : []
    };

    const isCustom = customBlogs.some((b) => b.id === editingBlog.id);
    if (isCustom) {
      const nextCustom = customBlogs.map((b) => (b.id === editingBlog.id ? { ...b, ...updatedFields } : b));
      setCustomBlogs(nextCustom);
      localStorage.setItem('lt_custom_blogs', JSON.stringify(nextCustom));
    } else {
      const nextEdits = { ...blogEdits, [editingBlog.id]: updatedFields };
      setBlogEdits(nextEdits);
      localStorage.setItem('lt_blog_edits', JSON.stringify(nextEdits));
    }

    setEditingBlog(null);
    notifySync();
    showToast?.('✓ Blog updated successfully.');
  };

  const handleCreateBlog = (e) => {
    e.preventDefault();
    if (!formTitle.trim() || !formImage.trim() || !formSummary.trim() || !formContent.trim()) {
      showToast?.('Please fill in Title, Cover Image, Summary, and Content.');
      return;
    }

    const newBlog = {
      id: `blog_staff_${Date.now()}`,
      title: formTitle.trim(),
      game: formGame,
      year: String(new Date().getFullYear()),
      category: 'Staff Published',
      image: formImage.trim(),
      summary: formSummary.trim(),
      content: formContent.trim(),
      backlinks: formBacklinkUrl.trim()
        ? [{ label: formBacklinkLabel.trim() || 'Official Source', url: formBacklinkUrl.trim() }]
        : [],
      date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      author: isSuperAdmin ? 'Super Admin' : 'Staff Editor'
    };

    const nextCustom = [newBlog, ...customBlogs];
    setCustomBlogs(nextCustom);
    localStorage.setItem('lt_custom_blogs', JSON.stringify(nextCustom));
    setShowCreateModal(false);
    notifySync();
    showToast?.('✓ Staff blog published.');
  };

  const handleDeleteBlog = (blog) => {
    if (!isSuperAdmin) {
      showToast?.('⛔ Delete permission is restricted to Super Admin.');
      return;
    }
    const nextDeleted = Array.from(new Set([...deletedIds, blog.id]));
    setDeletedIds(nextDeleted);
    localStorage.setItem('lt_deleted_blog_ids', JSON.stringify(nextDeleted));

    const nextCustom = customBlogs.filter((b) => b.id !== blog.id);
    setCustomBlogs(nextCustom);
    localStorage.setItem('lt_custom_blogs', JSON.stringify(nextCustom));

    const nextArchived = archivedNewsBlogs.filter((b) => b.id !== blog.id);
    setArchivedNewsBlogs(nextArchived);
    localStorage.setItem('lt_archived_news_blogs', JSON.stringify(nextArchived));

    notifySync();
    showToast?.('🗑️ Blog deleted.');
  };

  return (
    <section className="bg-white rounded-[16px] p-4 sm:p-5 border border-[#D1D1D1]/60 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-4 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#F3F4F6]">
        <div>
          <h3 className="text-[15px] font-bold text-[#1F2937] tracking-tight flex items-center gap-2">
            <span className="material-symbols-outlined text-[#C5A059] text-[20px]">article</span>
            Blogs Manager ({allBlogs.length})
          </h3>
          <p className="text-[11px] text-[#6B7280] mt-0.5">
            Preview and edit published blogs. {isSuperAdmin ? 'Super Admin can also delete blogs.' : 'Staff can view, upload, and edit blogs (delete is Super Admin only).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search blogs..."
            className="px-3 py-1.5 rounded-xl border border-gray-300 text-xs focus:outline-none focus:border-[#C5A059]"
          />
          <button
            type="button"
            onClick={openCreateModal}
            className="px-3.5 py-2 rounded-xl bg-[#1F2937] hover:bg-black text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]">add</span>
            <span>Upload Blog</span>
          </button>
        </div>
      </div>

      {allBlogs.length === 0 ? (
        <div className="py-10 text-center text-gray-400 text-xs">
          No blogs found. Click &ldquo;Upload Blog&rdquo; or sync Web Researcher feeds.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {allBlogs.map((blog) => (
            <div key={blog.id} className="rounded-xl border border-gray-200 overflow-hidden bg-gray-50 flex flex-col">
              <img
                src={blog.image}
                alt={blog.title}
                className="w-full h-36 object-cover bg-black"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#C5A059]">{blog.game || 'Esports'}</span>
                    <span className="text-[10px] text-gray-400 font-mono">{blog.date}</span>
                  </div>
                  <h4 className="text-xs font-bold text-gray-900 line-clamp-2">{blog.title}</h4>
                  <p className="text-[11px] text-gray-600 mt-1 line-clamp-2">{blog.summary}</p>
                </div>

                <div className="pt-2.5 border-t border-gray-200 flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setPreviewBlog(blog)}
                    className="px-2.5 py-1 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-800 text-[10px] font-bold cursor-pointer flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[13px]">visibility</span>
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(blog)}
                    className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[13px]">edit</span>
                    <span>Edit</span>
                  </button>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDeleteBlog(blog)}
                      className="ml-auto px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 text-[10px] font-bold cursor-pointer flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[13px]">delete</span>
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Preview Modal */}
      {previewBlog && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setPreviewBlog(null)}>
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4 border-b border-gray-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#C5A059]">{previewBlog.game} &bull; {previewBlog.date}</span>
                <h3 className="text-lg font-black text-gray-900 mt-0.5">{previewBlog.title}</h3>
              </div>
              <button type="button" onClick={() => setPreviewBlog(null)} className="text-gray-500 font-bold cursor-pointer">✕</button>
            </div>
            {previewBlog.image && (
              <img src={previewBlog.image} alt={previewBlog.title} className="w-full h-56 object-cover rounded-xl bg-black" />
            )}
            <p className="text-xs font-semibold text-gray-700">{previewBlog.summary}</p>
            <div className="text-xs text-gray-600 whitespace-pre-line leading-relaxed">{previewBlog.content}</div>
            {Array.isArray(previewBlog.backlinks) && previewBlog.backlinks.length > 0 && (
              <div className="pt-3 border-t border-gray-100 flex flex-wrap gap-2">
                {previewBlog.backlinks.map((bl, idx) => (
                  <a key={idx} href={bl.url} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-blue-600 hover:underline">
                    {bl.label} &rarr;
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit / Upload Modal */}
      {(editingBlog || showCreateModal) && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => { setEditingBlog(null); setShowCreateModal(false); }}
        >
          <form
            onSubmit={editingBlog ? handleSaveEdit : handleCreateBlog}
            className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-3.5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-base font-black text-gray-900 uppercase">
                {editingBlog ? 'Edit Blog' : 'Upload Staff Blog'}
              </h3>
              <button
                type="button"
                onClick={() => { setEditingBlog(null); setShowCreateModal(false); }}
                className="text-gray-500 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 mb-1">Heading / Title *</label>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Game</label>
                <select
                  value={formGame}
                  onChange={(e) => setFormGame(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs bg-white"
                >
                  <option value="BGMI">BGMI</option>
                  <option value="PUBG Mobile">PUBG Mobile</option>
                  <option value="Free Fire MAX">Free Fire MAX</option>
                  <option value="Chess.com">Chess.com</option>
                  <option value="Valorant">Valorant</option>
                  <option value="Esports News">Esports News</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Cover Image URL *</label>
                <input
                  type="url"
                  required
                  value={formImage}
                  onChange={(e) => setFormImage(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 mb-1">Short Summary *</label>
              <input
                type="text"
                required
                value={formSummary}
                onChange={(e) => setFormSummary(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 mb-1">Message Body *</label>
              <textarea
                rows={5}
                required
                value={formContent}
                onChange={(e) => setFormContent(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Backlink Label</label>
                <input
                  type="text"
                  value={formBacklinkLabel}
                  onChange={(e) => setFormBacklinkLabel(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Official Source URL</label>
                <input
                  type="url"
                  value={formBacklinkUrl}
                  onChange={(e) => setFormBacklinkUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-bold cursor-pointer"
            >
              {editingBlog ? 'Save Blog Changes' : 'Publish Blog'}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
