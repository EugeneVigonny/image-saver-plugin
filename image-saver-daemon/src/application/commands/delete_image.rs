use std::{
    fs,
    io::ErrorKind,
    path::PathBuf,
};

use sqlx::SqlitePool;

use crate::infrastructure::sqlite_files;

#[derive(Debug)]
pub enum DeleteImageError {
    NotFound,
    Io(String),
}

/// Deletes the on-disk file at the DB `path` (if present) and the SQLite row for `id`.
pub async fn delete_image(pool: &SqlitePool, id: i64) -> Result<i64, DeleteImageError> {
    let record = sqlite_files::get_file_by_id(pool, id)
        .await
        .map_err(DeleteImageError::Io)?
        .ok_or(DeleteImageError::NotFound)?;

    let file_path = PathBuf::from(&record.path);
    match fs::remove_file(&file_path) {
        Ok(()) => {}
        Err(error) if error.kind() == ErrorKind::NotFound => {}
        Err(error) => {
            return Err(DeleteImageError::Io(format!(
                "failed to delete file {}: {error}",
                file_path.display()
            )));
        }
    }

    let deleted = sqlite_files::delete_file_by_id(pool, id)
        .await
        .map_err(DeleteImageError::Io)?;
    if !deleted {
        return Err(DeleteImageError::NotFound);
    }

    Ok(id)
}
