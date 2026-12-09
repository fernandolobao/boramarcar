'use client';

import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { checkImageUpload } from '@boramarcar/core/images';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { shrinkImage } from '@/lib/shrink-image';
import { Icon, type IconName } from './icons';

/**
 * Editor de texto rico dos avisos (`/admin`): negrito, itálico, sublinhado, riscado, subtítulo,
 * citação, listas, alinhamento, links e imagens (enviadas para o ArcanaKin). Devolve HTML; o
 * servidor limpa com uma lista branca antes de gravar. Barra de ferramentas com `role="toolbar"`,
 * botões com nome e estado (`aria-pressed`); atalhos de teclado do editor (Ctrl/⌘+B, I, U…).
 */
export function RichTextEditor({
  labelId,
  describedBy,
  value,
  onChange,
}: {
  /** Id do rótulo visível do campo. */
  labelId: string;
  describedBy?: string;
  /** HTML inicial (ao trocar de aviso, o componente é recriado com `key`). */
  value: string;
  onChange: (html: string, empty: boolean) => void;
}) {
  const t = useTranslations('admin.announcements.editor');
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        horizontalRule: false,
        link: {
          openOnClick: false,
          autolink: true,
          protocols: ['https', 'http', 'mailto'],
          HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer nofollow' },
        },
      }),
      Image.configure({ inline: false }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class: 'rich-text input min-h-40 py-2 focus-visible:outline-2',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-labelledby': labelId,
        ...(describedBy ? { 'aria-describedby': describedBy } : {}),
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.getHTML(), e.isEmpty),
  });

  return (
    <div className="space-y-2">
      {editor && <Toolbar editor={editor} />}
      <EditorContent editor={editor} />
      {!editor && <p className="muted text-sm">{t('loading')}</p>}
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const t = useTranslations('admin.announcements.editor');
  const ti = useTranslations('imageUpload');
  const id = useId();
  const file = useRef<HTMLInputElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [href, setHref] = useState('');
  const [status, setStatus] = useState('');
  const [uploading, setUploading] = useState(false);
  // Estado dos botões (negrito ligado, alinhamento atual…) acompanha a seleção.
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      heading: e.isActive('heading', { level: 2 }),
      quote: e.isActive('blockquote'),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      link: e.isActive('link'),
      left: e.isActive({ textAlign: 'left' }),
      center: e.isActive({ textAlign: 'center' }),
      right: e.isActive({ textAlign: 'right' }),
    }),
  });

  const button = (
    icon: IconName,
    label: string,
    pressed: boolean | null,
    action: () => void,
    disabled = false,
  ) => (
    <button
      type="button"
      className={`${pressed ? 'btn-primary' : 'btn-secondary'} min-h-9 px-2`}
      aria-label={label}
      title={label}
      {...(pressed === null ? {} : { 'aria-pressed': pressed })}
      disabled={disabled}
      onClick={action}
    >
      <Icon name={icon} />
    </button>
  );
  const chain = () => editor.chain().focus();

  const applyLink = () => {
    const url = href.trim();
    if (!url) {
      chain().extendMarkRange('link').unsetLink().run();
    } else {
      const full = /^(https?:|mailto:)/i.test(url) ? url : `https://${url}`;
      chain().extendMarkRange('link').setLink({ href: full }).run();
    }
    setLinkOpen(false);
    setHref('');
  };

  const upload = async (picked: File) => {
    setStatus('');
    const blob = await shrinkImage(picked);
    const problem = checkImageUpload({ type: blob.type, size: blob.size });
    if (problem) return setStatus(ti(`error.${problem}`));
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', blob, 'imagem');
      const { url } = await api<{ url: string }>('/api/v1/admin/announcements/images', {
        method: 'POST',
        body: form,
      });
      chain().setImage({ src: url, alt: '' }).run();
      setStatus(t('imageAdded'));
    } catch {
      setStatus(ti('error.unavailable'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div role="toolbar" aria-label={t('toolbar')} className="flex flex-wrap gap-1">
        {button('textBold', t('bold'), state.bold, () => chain().toggleBold().run())}
        {button('textItalic', t('italic'), state.italic, () => chain().toggleItalic().run())}
        {button('textUnderline', t('underline'), state.underline, () =>
          chain().toggleUnderline().run(),
        )}
        {button('textStrike', t('strike'), state.strike, () => chain().toggleStrike().run())}
        {button('textHeading', t('heading'), state.heading, () =>
          chain().toggleHeading({ level: 2 }).run(),
        )}
        {button('textQuote', t('quote'), state.quote, () => chain().toggleBlockquote().run())}
        {button('listBulleted', t('bulletList'), state.bullet, () =>
          chain().toggleBulletList().run(),
        )}
        {button('listNumbered', t('orderedList'), state.ordered, () =>
          chain().toggleOrderedList().run(),
        )}
        {button('alignLeft', t('alignLeft'), state.left, () => chain().setTextAlign('left').run())}
        {button('alignCenter', t('alignCenter'), state.center, () =>
          chain().setTextAlign('center').run(),
        )}
        {button('alignRight', t('alignRight'), state.right, () =>
          chain().setTextAlign('right').run(),
        )}
        {button('insertLink', t('link'), state.link, () => {
          setHref((editor.getAttributes('link').href as string | undefined) ?? '');
          setLinkOpen((open) => !open);
        })}
        {state.link &&
          button('removeLink', t('unlink'), null, () =>
            chain().extendMarkRange('link').unsetLink().run(),
          )}
        {button('insertImage', t('image'), null, () => file.current?.click(), uploading)}
        <input
          ref={file}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            e.target.value = '';
            if (picked) void upload(picked);
          }}
        />
      </div>
      {linkOpen && (
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            <label className="label" htmlFor={`${id}-href`}>
              {t('linkLabel')}
            </label>
            <input
              id={`${id}-href`}
              className="input"
              type="url"
              inputMode="url"
              placeholder="https://"
              value={href}
              onChange={(e) => setHref(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyLink();
                }
                if (e.key === 'Escape') setLinkOpen(false);
              }}
            />
          </div>
          <button type="button" className="btn-secondary" onClick={applyLink}>
            {t('linkApply')}
          </button>
        </div>
      )}
      <p role="status" className="muted text-sm">
        {uploading ? t('imageUploading') : status}
      </p>
    </div>
  );
}
