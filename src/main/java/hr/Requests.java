package hr;

import java.time.*;
import jakarta.validation.constraints.*;

final class Requests {
    private Requests() {}
    record Department(Integer id,@NotBlank @Size(max=50) String name){}
    record Employee(Integer id,@NotBlank @Email @Size(max=100) String email,
        @NotBlank @Size(max=50) String name,@NotBlank @Size(max=50) String title,
        @NotNull @PastOrPresent LocalDate joined,@Positive int department,String password){}
    record Goal(@NotNull YearMonth period,@NotBlank @Size(max=100) String title,
                @NotBlank @Size(max=500) String detail){}
    record Rating(@NotNull @Min(0) @Max(100) Integer value,@NotBlank @Size(max=500) String note){}
}
