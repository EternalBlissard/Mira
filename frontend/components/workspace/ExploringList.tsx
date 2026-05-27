interface Props {
  tags: string[];
}

export default function ExploringList({ tags }: Props) {
  if (tags.length === 0) return null;

  return (
    <div className="exploring-list-block shrink-0">
      <p className="exploring-list-label">Exploring</p>
      <ul className="exploring-list">
        {tags.map((tag) => (
          <li key={tag} className="exploring-list-item" title={tag}>
            {tag}
          </li>
        ))}
      </ul>
    </div>
  );
}
