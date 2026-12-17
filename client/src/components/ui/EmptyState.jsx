const EmptyState = ({
  title = 'Nothing here yet',
  description = 'Check back soon for updates.',
}) => {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-1">
      <p className="text-base font-semibold text-slate-800">{title}</p>
      <p className="text-sm text-slate-500">{description}</p>
    </div>
  );
};

export default EmptyState;
