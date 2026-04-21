package com.wm.agent.tailer;

import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.UUID;
import java.util.function.Consumer;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@RequiredArgsConstructor
@Slf4j
public class FileWatcher {

  private final String name;
  private final String source;
  private final Path path;
  private final OffsetStore offsetStore;
  private final Consumer<TailerEvent> consumer;

  public void poll() {
    if (!Files.exists(path)) {
      return;
    }
    try {
      long fileSize = Files.size(path);
      long offset = offsetStore.getOffset(path.toString());
      if (fileSize < offset) {
        offset = 0L;
      }
      if (fileSize <= offset) {
        return;
      }
      int readLines = 0;
      long newOffset;
      try (RandomAccessFile raf = new RandomAccessFile(path.toFile(), "r")) {
        raf.seek(offset);
        String line;
        while (readLines < 100 && (line = raf.readLine()) != null) {
          long lineOffset = raf.getFilePointer();
          TailerEvent event =
              TailerEvent.builder()
                  .id(UUID.randomUUID().toString())
                  .source(source)
                  .filename(path.getFileName().toString())
                  .rawLine(line)
                  .byteOffset(lineOffset)
                  .capturedAt(Instant.now())
                  .build();
          consumer.accept(event);
          readLines++;
        }
        newOffset = raf.getFilePointer();
      }
      offsetStore.saveOffset(path.toString(), newOffset);
      if (readLines > 0) {
        log.info("Read {} lines from {} ({})", readLines, name, path);
      }
    } catch (IOException e) {
      log.warn("FileWatcher poll failed for {}: {}", path, e.getMessage());
    }
  }
}

