package com.withly;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class WithlyApplication {
    @org.springframework.context.annotation.Bean
    org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer strictStrings() {
        return builder -> builder.withCoercionConfig(String.class, config -> {
            for (var shape : java.util.List.of("Integer","Boolean","Float")) {
                config.setCoercion(tools.jackson.databind.cfg.CoercionInputShape.valueOf(shape),
                        tools.jackson.databind.cfg.CoercionAction.Fail);
            }
        });
    }

    public static void main(String[] args) {
        SpringApplication.run(WithlyApplication.class, args);
    }
}
