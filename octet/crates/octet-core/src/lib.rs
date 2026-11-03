//! Octet's library: the books, what you keep from them, spaced review, and
//! timed exam practice.

pub mod bundle;
pub mod content;
pub mod exam;
pub mod review;
pub mod store;

pub use content::{load_library, Block, Book, Page};
pub use exam::Attempt;
pub use review::{Card, Grade};
pub use store::{Data, Store};
