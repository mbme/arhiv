import { useCardContext } from '../CardsController';
import { EditableCard, type EditableCardProps } from './EditableCard';

/** Bind the Clone action for the regular and forced document editors. */
export function DocumentCard({ document, options, ...props }: EditableCardProps) {
  const { controller } = useCardContext();
  return (
    <EditableCard
      {...props}
      document={document}
      options={[
        ...options,
        {
          text: `Clone ${document.documentType}`,
          icon: 'duplicate-document',
          onClick: () => {
            controller.newDocument(document.documentType, document.data);
          },
        },
      ]}
    />
  );
}
