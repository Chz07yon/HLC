export function RuleSourcesModalContent({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  if (!isOpen) return null;

  const sources = [
    {
      category: 'Volume & Habitability',
      references: [
        { title: 'NASA STD-3001 Volume 2', description: 'Human Integration Design Handbook - Habitability requirements', url: 'https://www.nasa.gov/human-research/human-systems-integration/human-integration-design-handbook' },
        { title: 'ISO 24621', description: 'Space systems - Crewed spacecraft habitability', url: 'https://www.iso.org/standard/74568.html' },
        { title: 'Mars DRM 5.0', description: 'NASA Mars Design Reference Mission 5.0 - Habitat volume allocations', url: 'https://www.nasa.gov/exploration/human-exploration/mars-reference-mission' },
      ],
    },
    {
      category: 'Acoustics & Noise',
      references: [
        { title: 'ISS Acoustic Limits (SPC-001)', description: 'International Space Station noise exposure limits for crew health', url: 'https://www.nasa.gov/mission_pages/station/research/experiments/1159.html' },
        { title: 'WHO Environmental Noise Guidelines', description: 'World Health Organization guidelines for community noise', url: 'https://www.who.int/publications/i/item/9789289053563' },
      ],
    },
    {
      category: 'Egress & Life Safety',
      references: [
        { title: 'NFPA 101 Life Safety Code', description: 'Means of egress requirements for occupant safety', url: 'https://www.nfpa.org/codes-and-standards/all-codes-and-standards/list-of-codes-and-standards/detail?code=101' },
        { title: 'ISO 23232', description: 'Space systems - Emergency egress and rescue', url: 'https://www.iso.org/standard/72718.html' },
      ],
    },
    {
      category: 'Medical, Exercise & Crew Health',
      references: [
        { title: 'ISRO-AIIMS Space Medicine Research', description: 'Joint research on musculoskeletal, infection control, and behavioural health in spaceflight', url: 'https://www.isro.gov.in/space-medicine' },
        { title: 'NASA HRP Evidence Books', description: 'Human Research Program evidence reports on exercise, sleep, and medical capabilities', url: 'https://humanresearchroadmap.nasa.gov/evidence/' },
      ],
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="fixed inset-0 bg-black/50 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="w-full max-w-2xl max-h-[80vh] bg-space-card border border-space-border rounded-lg overflow-hidden flex flex-col animate-slide-in m-4">
        <div className="flex items-center justify-between p-4 border-b border-space-border">
          <h2 className="text-lg font-semibold text-space-orange flex items-center gap-2">
            <span className="text-xl">📚</span>
            Rule Sources & Assumptions
          </h2>
          <button
            onClick={onClose}
            className="p-2 bg-space-bg border border-space-border rounded text-gray-400 hover:text-white hover:border-space-orange transition-colors"
            aria-label="Close rule sources"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          <div className="p-3 bg-space-orange/10 border border-space-orange/30 rounded">
            <p className="text-xs text-space-orange text-center font-medium">
              ⚠️ Numeric thresholds are editable assumptions, not official standards. 
              See Rules Editor (⚙️) to adjust values.
            </p>
          </div>

          {sources.map((section) => (
            <section key={section.category}>
              <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3 flex items-center gap-2">
                {section.category}
              </h3>
              <div className="space-y-2">
                {section.references.map((ref) => (
                  <div key={ref.title} className="p-3 bg-space-bg border border-space-border rounded">
                    <div className="flex items-start gap-3">
                      <span className="text-lg">📄</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate">{ref.title}</p>
                        <p className="text-xs text-gray-400 mt-1">{ref.description}</p>
                        <a
                          href={ref.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-space-accent hover:underline mt-1 inline-block"
                        >
                          View source →
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="p-4 border-t border-space-border flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-space-accent/20 border border-space-accent rounded text-space-accent hover:bg-space-accent/30 transition-colors text-sm font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}