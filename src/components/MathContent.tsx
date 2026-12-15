import React, { useMemo } from 'react';
import { renderMathMarkdown, renderQuestionImageHtml } from '@math/math-renderer';

interface MathContentProps {
  content?: string | null;
  inline?: boolean;
  className?: string;
}

/**
 * Ultra-fast synchronous KaTeX + Markdown + BBT/tkztab/tabular + DOMPurify renderer
 */
export const MathContent: React.FC<MathContentProps> = ({ content, inline = false, className = '' }) => {
  const html = useMemo(() => renderMathMarkdown(content, { inline }), [content, inline]);
  if (!html) return null;
  const Tag = inline ? 'span' : 'div';
  return (
    <Tag
      className={`tbs-math-content leading-relaxed break-words ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};

export const QuestionImageView: React.FC<{ image?: string | null; className?: string }> = ({
  image,
  className = '',
}) => {
  const html = useMemo(() => renderQuestionImageHtml(image), [image]);
  if (!html) return null;
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
};
