'use client';

import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Bold, Italic, Strikethrough, List, ListOrdered, Heading2, Undo, Redo } from 'lucide-react';

export default function RichTextEditor({ content, onChange }: { content: string, onChange: (html: string) => void }) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: content,
    immediatelyRender: false, // Mencegah error Hydration di Next.js
    editorProps: {
      attributes: {
        // Styling dasar saat mengetik
        class: 'prose prose-invert max-w-none focus:outline-none min-h-[500px] text-gray-300 leading-relaxed',
      },
    },
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
  });

  if (!editor) return null;

  return (
    <div className="flex flex-col h-full">
      {/* TOOLBAR EDITOR */}
      <div className="sticky top-0 bg-[#0B0D12] z-10 flex items-center gap-1 p-2 border-b border-[#222634] mb-4">
        <button
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`p-2 rounded-lg transition-colors hover:bg-[#181C26] ${editor.isActive('bold') ? 'bg-[#181C26] text-purple-400' : 'text-gray-400'}`}
          title="Bold (Ctrl+B)"
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`p-2 rounded-lg transition-colors hover:bg-[#181C26] ${editor.isActive('italic') ? 'bg-[#181C26] text-purple-400' : 'text-gray-400'}`}
          title="Italic (Ctrl+I)"
        >
          <Italic className="w-4 h-4" />
        </button>
        <button
          onClick={() => editor.chain().focus().toggleStrike().run()}
          className={`p-2 rounded-lg transition-colors hover:bg-[#181C26] ${editor.isActive('strike') ? 'bg-[#181C26] text-purple-400' : 'text-gray-400'}`}
          title="Strikethrough"
        >
          <Strikethrough className="w-4 h-4" />
        </button>
        <div className="w-px h-6 bg-[#222634] mx-1"></div>
        <button
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={`p-2 rounded-lg transition-colors hover:bg-[#181C26] ${editor.isActive('heading', { level: 2 }) ? 'bg-[#181C26] text-purple-400' : 'text-gray-400'}`}
          title="Heading"
        >
          <Heading2 className="w-4 h-4" />
        </button>
        <button
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={`p-2 rounded-lg transition-colors hover:bg-[#181C26] ${editor.isActive('bulletList') ? 'bg-[#181C26] text-purple-400' : 'text-gray-400'}`}
          title="Bullet List"
        >
          <List className="w-4 h-4" />
        </button>
        <button
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={`p-2 rounded-lg transition-colors hover:bg-[#181C26] ${editor.isActive('orderedList') ? 'bg-[#181C26] text-purple-400' : 'text-gray-400'}`}
          title="Numbered List"
        >
          <ListOrdered className="w-4 h-4" />
        </button>
        <div className="w-px h-6 bg-[#222634] mx-1"></div>
        <button onClick={() => editor.chain().focus().undo().run()} className="p-2 rounded-lg text-gray-400 hover:bg-[#181C26]" title="Undo (Ctrl+Z)">
          <Undo className="w-4 h-4" />
        </button>
        <button onClick={() => editor.chain().focus().redo().run()} className="p-2 rounded-lg text-gray-400 hover:bg-[#181C26]" title="Redo (Ctrl+Y)">
          <Redo className="w-4 h-4" />
        </button>
      </div>

      {/* AREA KETIK */}
      <div className="flex-1 cursor-text" onClick={() => editor.chain().focus().run()}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}