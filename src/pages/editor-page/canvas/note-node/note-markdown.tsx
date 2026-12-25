import React from 'react';
import type { Components } from 'react-markdown';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// Outside of the component: a new function would be a new kind of element,
// and all of the text would be built again whenever the note changes.
const components: Components = {
    h1: (props) => (
        <h1 className="mt-2 mb-1.5 text-base font-bold first:mt-0" {...props} />
    ),
    h2: (props) => (
        <h2 className="mt-2 mb-1 text-[15px] font-bold first:mt-0" {...props} />
    ),
    h3: (props) => (
        <h3 className="mt-1.5 mb-1 text-sm font-bold first:mt-0" {...props} />
    ),
    h4: (props) => (
        <h4
            className="mt-1.5 mb-0.5 text-sm font-semibold first:mt-0"
            {...props}
        />
    ),
    h5: (props) => (
        <h5
            className="mt-1.5 mb-0.5 text-sm font-semibold first:mt-0"
            {...props}
        />
    ),
    h6: (props) => (
        <h6
            className="mt-1.5 mb-0.5 text-sm font-medium first:mt-0"
            {...props}
        />
    ),
    pre: (props) => (
        <pre
            className="my-1.5 overflow-auto rounded-md bg-foreground/8 p-2 first:mt-0 [&_code]:bg-transparent [&_code]:p-0"
            {...props}
        />
    ),
    code: (props) => (
        <code
            {...props}
            className="rounded-sm bg-foreground/10 px-1 py-0.5 font-mono text-xs"
        />
    ),
    img: ({ alt, src }) => (
        <span className="text-muted-foreground italic">
            [{alt || src || 'image'}]
        </span>
    ),
    a: ({ href, title, children }) => (
        <a
            href={href}
            title={title}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="font-medium text-link underline decoration-link/50 hover:decoration-link"
        >
            {children}
        </a>
    ),
    ul: (props) => (
        <ul className="my-1 list-disc space-y-0.5 pl-5 first:mt-0" {...props} />
    ),
    ol: (props) => (
        <ol
            className="my-1 list-decimal space-y-0.5 pl-5 first:mt-0"
            {...props}
        />
    ),
    li: (props) => <li className="pl-0.5" {...props} />,
    p: (props) => <p className="my-1 first:mt-0" {...props} />,
    blockquote: (props) => (
        <blockquote
            className="my-1.5 border-l-2 border-foreground/25 pl-2 text-muted-foreground italic first:mt-0"
            {...props}
        />
    ),
    hr: (props) => (
        <hr className="my-2 border-foreground/20 first:mt-0" {...props} />
    ),
    table: (props) => (
        <div className="my-1.5 overflow-auto first:mt-0">
            <table className="min-w-full border-collapse text-xs" {...props} />
        </div>
    ),
    thead: (props) => <thead className="bg-foreground/5" {...props} />,
    th: (props) => (
        <th
            className="border border-foreground/20 px-2 py-1 text-left font-semibold"
            {...props}
        />
    ),
    td: (props) => (
        <td className="border border-foreground/20 px-2 py-1" {...props} />
    ),
    strong: (props) => <strong className="font-semibold" {...props} />,
    em: (props) => <em className="italic" {...props} />,
};

/**
 * The text of a note. Raw HTML is shown as text (no rehype-raw) and images are
 * not loaded, so a note can neither run code nor fetch anything.
 */
export const NoteMarkdown: React.FC<{ children: string }> = React.memo(
    ({ children }) => (
        <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            skipHtml={false}
            components={components}
        >
            {children}
        </ReactMarkdown>
    )
);

NoteMarkdown.displayName = 'NoteMarkdown';
