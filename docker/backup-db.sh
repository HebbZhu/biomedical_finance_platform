#!/bin/bash

BACKUP_DIR="/backup"
DATE=$(date +"%Y%m%d_%H%M%S")
DB_NAME="bioval"
DB_USER="bioval_user"
DB_PASS="bioval_pass"
DB_HOST="db"
DB_PORT="5432"
RETENTION_DAYS=7

mkdir -p "$BACKUP_DIR"

echo "[$(date)] Starting database backup..."

pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -Fc -f "$BACKUP_DIR/bioval_$DATE.dump"

if [ $? -eq 0 ]; then
    echo "[$(date)] Database backup successful: bioval_$DATE.dump"
    
    gzip "$BACKUP_DIR/bioval_$DATE.dump"
    echo "[$(date)] Backup compressed: bioval_$DATE.dump.gz"
    
    echo "[$(date)] Cleaning up old backups (older than $RETENTION_DAYS days)..."
    find "$BACKUP_DIR" -name "bioval_*.dump.gz" -mtime +$RETENTION_DAYS -delete
    
    BACKUP_SIZE=$(du -h "$BACKUP_DIR/bioval_$DATE.dump.gz" | cut -f1)
    echo "[$(date)] Backup completed successfully. Size: $BACKUP_SIZE"
else
    echo "[$(date)] ERROR: Database backup failed!"
    exit 1
fi