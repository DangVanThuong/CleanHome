import React from 'react';
import { ChStatusBadge, type ChBadgeTone } from './ChStatusBadge.js';

export interface ChCardProps {
  title: string;
  description: string;
  priceLabel: string;
  metaLabel?: string;
  imageUrl?: string;
  badge?: { label: string; tone: ChBadgeTone };
  action?: React.ReactNode;
  selected?: boolean;
}

export function ChCard({
  title,
  description,
  priceLabel,
  metaLabel,
  imageUrl,
  badge,
  action,
  selected = false,
}: ChCardProps): React.JSX.Element {
  return (
    <article
      className={`ch-card ch-card--interactive ${selected ? 'ch-card--selected' : ''}`.trim()}
    >
      {imageUrl ? (
        <div className="ch-card__media">
          <img src={imageUrl} alt={title} loading="lazy" />
        </div>
      ) : null}
      <div className="ch-card__body">
        {badge ? <ChStatusBadge tone={badge.tone} label={badge.label} /> : null}
        <h3 className="ch-card__title">{title}</h3>
        <p className="ch-card__desc">{description}</p>
        {metaLabel ? (
          <span style={{ fontSize: 13, color: 'var(--ch-muted)' }}>{metaLabel}</span>
        ) : null}
      </div>
      <div className="ch-card__footer">
        <span className="ch-card__price">{priceLabel}</span>
        {action}
      </div>
    </article>
  );
}
