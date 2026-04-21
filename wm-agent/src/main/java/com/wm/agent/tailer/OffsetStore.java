package com.wm.agent.tailer;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.HashMap;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;

@Slf4j
public class OffsetStore {

  private static final TypeReference<Map<String, Long>> MAP_TYPE = new TypeReference<>() {};

  private final Path storePath;
  private final ObjectMapper mapper;
  private final Object lock = new Object();
  private final Map<String, Long> offsets = new HashMap<>();

  public OffsetStore(Path storePath, ObjectMapper mapper) {
    this.storePath = storePath;
    this.mapper = mapper;
    load();
  }

  public long getOffset(String key) {
    synchronized (lock) {
      return offsets.getOrDefault(key, 0L);
    }
  }

  public void saveOffset(String key, long offset) {
    synchronized (lock) {
      offsets.put(key, offset);
      persist();
    }
  }

  private void load() {
    synchronized (lock) {
      if (!Files.exists(storePath)) {
        return;
      }
      try {
        Map<String, Long> loaded = mapper.readValue(storePath.toFile(), MAP_TYPE);
        offsets.clear();
        offsets.putAll(loaded);
      } catch (IOException e) {
        log.warn("OffsetStore load failed for {}: {}", storePath, e.getMessage());
      }
    }
  }

  private void persist() {
    try {
      Path parent = storePath.getParent();
      if (parent != null) {
        Files.createDirectories(parent);
      }
      Path temp = storePath.resolveSibling(storePath.getFileName() + ".tmp");
      mapper.writerWithDefaultPrettyPrinter().writeValue(temp.toFile(), offsets);
      Files.move(temp, storePath, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    } catch (IOException e) {
      log.warn("OffsetStore persist failed for {}: {}", storePath, e.getMessage());
    }
  }
}

