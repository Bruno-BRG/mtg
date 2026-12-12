package com.manaforge.config;

import java.io.IOException;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

/** Serves the built React app from classpath:/static. Unknown non-API paths get index.html for client routes. */
@Configuration
public class SpaWebConfig implements WebMvcConfigurer {

    /** Vite puts the build's files under /assets/ with a hash in the name, so a change always changes the URL. */
    private static final CacheControl HASHED_ASSETS =
            CacheControl.maxAge(365, TimeUnit.DAYS).cachePublic().immutable();
    /** The page, the service worker and the manifest keep their names: a browser must ask before using them. */
    private static final CacheControl UNVERSIONED = CacheControl.noCache();

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/assets/**")
                .addResourceLocations("classpath:/static/assets/")
                .setCacheControl(HASHED_ASSETS);
        registry.addResourceHandler("/**")
                .addResourceLocations("classpath:/static/")
                .setCacheControl(UNVERSIONED)
                .resourceChain(true)
                .addResolver(new SpaFallbackResolver());
    }

    private static final class SpaFallbackResolver extends PathResourceResolver {

        @Override
        protected Resource getResource(String resourcePath, Resource location) throws IOException {
            if (resourcePath.equals("api") || resourcePath.startsWith("api/")) {
                return null;
            }
            Resource found = super.getResource(resourcePath, location);
            if (found != null || hasExtension(resourcePath)) {
                return found;
            }
            Resource index = new ClassPathResource("static/index.html");
            return index.exists() ? index : null;
        }

        private static boolean hasExtension(String path) {
            String last = List.of(path.split("/")).getLast();
            return last.contains(".");
        }
    }
}
