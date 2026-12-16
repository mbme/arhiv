use anyhow::Result;

use crate::entities::DocumentType;

use super::{BazaState, DocumentHead};

#[derive(Default)]
pub struct Filter {
    pub document_types: Vec<DocumentType>,
    pub query: String,
    pub page: u8,
    pub only_conflicts: bool,
}

impl Filter {
    pub fn should_show_document(&self, head: &DocumentHead) -> bool {
        self.should_show_document_type(head.get_type())
            && (!self.only_conflicts || head.is_conflict())
    }

    fn should_show_document_type(&self, document_type: &DocumentType) -> bool {
        self.document_types.contains(document_type)
            || (self.document_types.is_empty() && !document_type.is_erased())
    }
}

/// Selects archive-wide review membership independently of catalog filters.
#[derive(Clone, Copy, Debug)]
pub enum ReviewQueue {
    Staged,
    Conflicts,
}

#[derive(Debug)]
pub struct ListPage<'d> {
    pub items: Vec<&'d DocumentHead>,
    pub has_more: bool,
    pub total: usize,
}

const PAGE_SIZE: usize = 10;

impl BazaState {
    pub(crate) fn list_review_documents(&self, queue: ReviewQueue, page: u8) -> ListPage<'_> {
        let documents = self
            .iter_documents()
            .filter(|head| match queue {
                ReviewQueue::Staged => head.is_staged(),
                ReviewQueue::Conflicts => head.is_conflict(),
            })
            .collect();
        paginate_by_updated_at(documents, page)
    }

    pub fn list_documents(&self, filter: &Filter) -> Result<ListPage<'_>> {
        if filter.query.trim().is_empty() {
            let documents = self
                .iter_documents()
                .filter(|head| filter.should_show_document(head))
                .collect();
            Ok(paginate_by_updated_at(documents, filter.page))
        } else {
            let results = self
                .search
                .search(&filter.query)
                .map(|id| {
                    self.get_document(&id)
                        .expect("Document returned by search engine must exist")
                })
                .filter(|doc| filter.should_show_document(doc))
                .collect::<Vec<_>>();

            Ok(paginate(results, filter.page))
        }
    }
}

fn paginate_by_updated_at(mut documents: Vec<&DocumentHead>, page: u8) -> ListPage<'_> {
    documents.sort_by(|a, b| b.get_updated_at().cmp(a.get_updated_at()));
    paginate(documents, page)
}

fn paginate(documents: Vec<&DocumentHead>, page: u8) -> ListPage<'_> {
    let start = usize::from(page) * PAGE_SIZE;
    let total = documents.len();
    ListPage {
        items: documents.into_iter().skip(start).take(PAGE_SIZE).collect(),
        has_more: start + PAGE_SIZE < total,
        total,
    }
}

#[cfg(test)]
mod tests {
    use std::collections::HashSet;

    use serde_json::json;

    use crate::entities::{DocumentType, Id, new_document, new_empty_document};

    use super::*;

    #[test]
    fn test_list_documents() {
        let mut state = BazaState::new_test_state();

        let mut erased = new_empty_document().with_rev(json!({ "a": 1 }));
        erased.erase();
        let doc1 = new_document(json!({ "test": "value" })).with_rev(json!({ "a": 1 }));
        let doc2 = doc1
            .clone()
            .with_id(Id::new())
            .with_data(json!({ "test": "other value" }));
        state.insert_snapshots(vec![doc1, doc2, erased]);

        // Check if querying doesn't return erased documents by default
        {
            let result = state.list_documents(&Default::default()).unwrap();
            assert_eq!(result.items.len(), 2);
            assert!(result.items[0].get_updated_at() >= result.items[1].get_updated_at());
            assert!(!result.has_more);
            assert_eq!(result.total, 2);
        }

        // Check if query "Val" returns 2 documents
        {
            let filter = Filter {
                query: "Val".to_string(),
                ..Default::default()
            };

            let result = state.list_documents(&filter).unwrap();
            assert_eq!(result.items.len(), 2);
            assert!(result.items[0].get_updated_at() >= result.items[1].get_updated_at());
            assert!(!result.has_more);
            assert_eq!(result.total, 2);
        }

        // Check if query "oth" returns 1 document
        {
            let filter = Filter {
                query: "oth".to_string(),
                ..Default::default()
            };

            let result = state.list_documents(&filter).unwrap();
            assert_eq!(result.items.len(), 1);
            assert!(!result.has_more);
            assert_eq!(result.total, 1);
        }

        // Check if querying for erased document returns 1 erased document
        {
            let filter = Filter {
                document_types: vec![DocumentType::erased()],
                ..Default::default()
            };

            let result = state.list_documents(&filter).unwrap();
            assert_eq!(result.items.len(), 1);
            assert!(result.items[0].get_type().is_erased());
            assert!(!result.has_more);
            assert_eq!(result.total, 1);
        }

        // Add more documents to test pagination
        state.insert_snapshots(
            (0..PAGE_SIZE)
                .map(|_| new_document(json!({ "test": "value" })).with_rev(json!({ "a": 1 })))
                .collect(),
        );

        // Check if pagination works when no query
        {
            let filter = Filter {
                page: 0,
                ..Default::default()
            };

            let result = state.list_documents(&filter).unwrap();
            assert_eq!(result.items.len(), PAGE_SIZE);
            assert!(result.has_more);
            assert_eq!(result.total, 12);

            let filter = Filter {
                page: 1,
                ..Default::default()
            };

            let result = state.list_documents(&filter).unwrap();
            assert_eq!(result.items.len(), 2); // Remaining documents
            assert!(!result.has_more);
            assert_eq!(result.total, 12);

            let filter = Filter {
                page: 2,
                ..Default::default()
            };

            let result = state.list_documents(&filter).unwrap();
            assert!(result.items.is_empty());
            assert!(!result.has_more);
            assert_eq!(result.total, 12);
        }

        // Check if pagination works with query
        {
            let filter = Filter {
                page: 0,
                query: "val".to_string(),
                ..Default::default()
            };

            let result = state.list_documents(&filter).unwrap();
            assert_eq!(result.items.len(), PAGE_SIZE);
            assert!(result.has_more);
            assert_eq!(result.total, 12);

            let filter = Filter {
                page: 1,
                query: "val".to_string(),
                ..Default::default()
            };

            let result = state.list_documents(&filter).unwrap();
            assert_eq!(result.items.len(), 2); // Remaining documents
            assert!(!result.has_more);
            assert_eq!(result.total, 12);
        }
    }

    #[test]
    fn test_list_conflics() {
        let mut state = BazaState::new_test_state();

        let doc = new_document(json!({"test": "value"})).with_rev(json!({"r": 1}));
        let conflict1 = new_empty_document().with_rev(json!({"a": 1}));
        let conflict2 = conflict1.clone().with_rev(json!({"b": 1}));
        state.insert_snapshots(vec![doc.clone(), conflict1.clone(), conflict2.clone()]);

        // Default should include both normal and conflict documents
        {
            let result = state.list_documents(&Default::default()).unwrap();
            assert_eq!(result.items.len(), 2);
        }

        // Filter only_conflicts should return only the conflict document
        {
            let filter = Filter {
                only_conflicts: true,
                ..Default::default()
            };
            let result = state.list_documents(&filter).unwrap();
            assert_eq!(result.items.len(), 1);
            assert!(result.items[0].is_conflict());
        }
    }

    #[test]
    fn staged_queue_includes_creations_erasures_and_merges() -> Result<()> {
        let mut state = BazaState::new_test_state();
        let committed = new_empty_document().with_rev(json!({"a": 1}));
        let to_erase = new_empty_document().with_rev(json!({"a": 1}));
        let creation = new_empty_document();
        let merge = new_empty_document().with_rev(json!({"a": 1}));
        let other_branch = merge.clone().with_rev(json!({"b": 1}));
        state.insert_snapshots(vec![
            committed,
            to_erase.clone(),
            merge.clone(),
            other_branch,
        ]);

        assert_eq!(state.list_review_documents(ReviewQueue::Staged, 0).total, 0);

        state.stage_document(creation.clone(), &None)?;
        state.erase_document(&to_erase.id)?;
        state.stage_document(merge.clone(), &None)?;
        let page = state.list_review_documents(ReviewQueue::Staged, 0);
        let ids: HashSet<_> = page.items.iter().map(|head| head.get_id()).collect();
        assert_eq!(ids, HashSet::from([&creation.id, &to_erase.id, &merge.id]));
        assert_eq!(page.total, 3);

        let page = state.list_review_documents(ReviewQueue::Conflicts, 0);
        assert_eq!(page.total, 1);
        assert_eq!(page.items[0].get_id(), &merge.id);

        state.commit()?;
        assert_eq!(state.list_review_documents(ReviewQueue::Staged, 0).total, 0);
        assert_eq!(
            state.list_review_documents(ReviewQueue::Conflicts, 0).total,
            0
        );
        Ok(())
    }

    #[test]
    fn conflict_queue_includes_staged_erasures_without_changing_catalog_scope() -> Result<()> {
        let mut state = BazaState::new_test_state();
        let mut head = new_empty_document().with_rev(json!({"a": 1}));
        state.insert_snapshots(vec![head.clone(), head.clone().with_rev(json!({"b": 1}))]);
        head.erase();
        state.stage_document(head.clone(), &None)?;

        let review = state.list_review_documents(ReviewQueue::Conflicts, 0);
        assert_eq!(review.total, 1);
        assert_eq!(review.items[0].get_id(), &head.id);

        let catalog = state.list_documents(&Filter {
            only_conflicts: true,
            ..Default::default()
        })?;
        assert_eq!(catalog.total, 0);
        Ok(())
    }
}
